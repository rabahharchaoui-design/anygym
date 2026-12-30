// Runs with two stops under GPS wander (gps fixtures `wander`), through the live run, with the truth
// beside every leg that ends an auto pause: how long the runner really moved while the clock stood.
import { clockStopped, GAP_SEC } from '../../gps';
import { at, seeded, seededNormal, T0, wander } from '../../gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../goal';
import { liveStep, startLive } from '../live';
import { finishRun } from '../summary';

/** `every`: seconds between fixes, or 'sparse': 3 to 14 s at random (never a gap, GAP_SEC). */
export type Noisy = { seed: number; sigma: number; mps: number; every: 1 | 5 | 'sparse'; speed: boolean; standSec: number };

/** One leg off an auto pause (a real GPS gap that ends one is none): the seconds the clock took for it, and the true seconds moved since the clock stood. */
export type Leg = { meters: number; took: number; moved: number };

const STOPS_M = [700, 1600];
const TOTAL_M = 2400;

export function noisyRun({ seed, sigma, mps, every, speed, standSec }: Noisy) {
  const err = wander(seed, sigma);
  const normal = seededNormal(seed + 999);
  const rand = seeded(seed + 77);
  const movedAt = (sec: number) => STOPS_M.reduce((m, stop, i) => m - Math.max(0, Math.min(sec, stop / mps + (i + 1) * standSec) - (stop / mps + i * standSec)), sec);
  const endSec = Math.round(TOTAL_M / mps + STOPS_M.length * standSec);
  let live = startLive({ id: `noisy${seed}`, now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  const legs: Leg[] = [];
  let next = 0;
  let stoodAt = 0;
  for (let sec = 0; sec <= endSec; sec++) {
    const e = err();
    if (sec < next) continue;
    next = sec + (every === 'sparse' ? 3 + Math.floor(rand() * (GAP_SEC - 3)) : every);
    const running = movedAt(sec + 0.5) - movedAt(sec - 0.5) > 0.5;
    const point = { ...at(movedAt(sec) * mps + e.east, e.north, sec), ...(speed ? { speed: Math.max(0, (running ? mps : 0) + 0.2 * normal()) } : {}) };
    const before = live.tracker;
    const breaks = live.breaks.length;
    live = liveStep(live, { type: 'fix', point });
    const after = live.tracker;
    if (!clockStopped(before) && clockStopped(after)) stoodAt = sec;
    if (clockStopped(before) && after.lastRecorded !== before.lastRecorded && live.breaks.length === breaks) {
      legs.push({ meters: after.distanceM - before.distanceM, took: (after.movingMs - before.movingMs) / 1000, moved: movedAt(sec) - movedAt(stoodAt) });
    }
  }
  const row = finishRun(liveStep(live, { type: 'pause', now: T0 + endSec * 1000 }), T0 + endSec * 1000);
  return { row, legs, gaps: live.breaks.filter((b) => b.kind === 'gap').length, runSec: TOTAL_M / mps, standSec: standSec * STOPS_M.length };
}

export const NOISY_MPS = [1.4, 2.5, 3.5];

/** Every run of one kind of noise and fixes: three speeds, a short and a long stop, `seeds` seeds each. */
export const noisyRuns = (kind: Pick<Noisy, 'sigma' | 'every' | 'speed'>, seeds: number, speeds = NOISY_MPS) =>
  speeds.flatMap((mps) => [30, 90].flatMap((standSec) => Array.from({ length: seeds }, (_, i) => noisyRun({ ...kind, mps, standSec, seed: i + 1 }))));
