// Made up runs with stops, for the tests of the clock around an auto pause: run, stand, run again on a
// straight line, one fix every `every` seconds, with or without the phone's own speed.
import { at, T0 } from '../../gps/__tests__/fixtures';
import type { RawPoint } from '../../gps';
import { DEFAULT_RUN_SETUP } from '../goal';
import { liveStep, readLive, startLive, type LiveRun } from '../live';
import { finishRun } from '../summary';

export type StopPlan = {
  meters: number;
  /** Meters into the run where the runner stands for `standSec`. */
  stops: number[];
  standSec?: number;
  mps?: number;
  every?: number;
  /** The phone gives its own speed. */
  speed?: boolean;
  /** Fixes (seconds into the run) that never come. */
  lost?: (sec: number) => boolean;
};

/** The fixes of the plan, and the seconds really spent running. */
export function stopFixes({ meters, stops, standSec = 30, mps = 3, every = 1, speed = false, lost }: StopPlan): { fixes: RawPoint[]; runSec: number; endSec: number } {
  const runSec = meters / mps;
  const endSec = Math.ceil((runSec + stops.length * standSec) / every) * every;
  const fixes: RawPoint[] = [];
  for (let s = 0; s <= endSec; s += every) {
    let left = s;
    let m = 0;
    let moving = true;
    for (const stop of [...stops, Infinity]) {
      const need = (stop - m) / mps;
      if (left < need) {
        m += left * mps;
        break;
      }
      m = stop;
      left -= need;
      moving = left >= standSec;
      if (!moving) break;
      left -= standSec;
    }
    if (!lost?.(s)) fixes.push({ ...at(Math.min(m, meters), 0, s), ...(speed ? { speed: moving && m < meters ? mps : 0 } : {}) });
  }
  return { fixes, runSec, endSec };
}

/** The plan through the live run; `onStep` sees every step, `standingSec` is what the clock counted while the runner stood. */
export function runStops(plan: StopPlan, onStep?: (before: LiveRun, after: LiveRun) => void) {
  const { fixes, runSec, endSec } = stopFixes(plan);
  let live = startLive({ id: 'stops', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  for (const point of fixes) {
    const next = liveStep(live, { type: 'fix', point });
    onStep?.(live, next);
    live = next;
  }
  const end = T0 + endSec * 1000;
  const reading = readLive(live);
  const row = finishRun(liveStep(live, { type: 'pause', now: end }), end);
  return { live, row, runSec, reading, untimedM: row.distanceM - row.timedM! };
}
