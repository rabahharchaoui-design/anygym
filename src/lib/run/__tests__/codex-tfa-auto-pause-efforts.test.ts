import { expect, it } from 'vitest';
import { at, T0 } from '../../gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../goal';
import { liveStep, readLive, startLive } from '../live';
import { finishRun } from '../summary';
import { recordBoard } from '../records';
import { ghostResult } from '../ghost';

// SPEC 0, 12.3 and 12.9: auto-paused time is not moving time; records and ghost results must be honest.
// audit-audit-theme-numbers-units-and-rounding-20261129.md finding 1.
function route(id: string, stop: boolean) {
  let live = startLive({ id, now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  const fix = (meters: number, seconds: number) => { live = liveStep(live, { type: 'fix', point: at(meters, 0, seconds) }); };
  for (let s = 0; s <= 750; s++) fix(s * 4, s);
  if (stop) {
    for (let s = 751; s <= 930; s++) fix(3000, s);
    expect(readLive(live).status).toBe('auto-paused');
  }
  for (let s = 1; s <= 750; s++) fix(3000 + s * 4, 750 + (stop ? 180 : 0) + s);
  const end = T0 + (1500 + (stop ? 180 : 0)) * 1000;
  live = liveStep(live, { type: 'pause', now: end });
  return finishRun(live, end);
}

// audit-audit-theme-numbers-units-and-rounding-20261129.md finding 1.
it.fails('does not include stopped time in the fastest 5 km record', () => {
  const run = route('paused', true);
  expect(run.distanceM).toBeGreaterThan(5000);
  expect(run.elapsedSec - run.movingSec).toBeGreaterThan(120);
  const hit = recordBoard([run]).find((slot) => slot.id === '5k')!.hit;
  // If the resumed leg cannot be timed honestly, no 5 km record is also acceptable.
  if (hit) expect(hit.value).toBeLessThanOrEqual(run.movingSec * 5000 / run.distanceM + 15);
});

// audit-audit-theme-numbers-units-and-rounding-20261129.md finding 1.
it.fails('does not count stopped time against a runner racing an equally paced ghost', () => {
  const ghost = route('ghost', false);
  const run = { ...route('paused', true), ghostOfRunId: ghost.id };
  const result = ghostResult(run, [ghost, run]);
  // A comparison may be withheld where the resumed leg has no trustworthy timing.
  if (result) expect(Math.abs(result.seconds)).toBeLessThan(30);
});
