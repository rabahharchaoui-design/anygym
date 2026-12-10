import { expect, it } from 'vitest';
import { at, T0 } from '../../gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../goal';
import { liveStep, readLive, startLive } from '../live';
import { recordBoard } from '../records';
import { finishRun } from '../summary';

// SPEC 0, 12.3 and 12.9: a fastest mile must have a trustworthy time.
// audit-audit-theme-data-honesty-20261210.md finding 1.
it.fails('does not award a fastest mile spanning the untimed auto-pause return leg', () => {
  let live = startLive({ id: 'resume', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'mi', autoPause: true });
  const fix = (meters: number, seconds: number) => {
    live = liveStep(live, { type: 'fix', point: at(meters, 0, seconds) });
  };
  for (let s = 0; s <= 225; s++) fix(s * 4, s);
  for (let s = 226; s <= 405; s++) fix(900, s);
  expect(readLive(live).status).toBe('auto-paused');
  for (let s = 1; s <= 225; s++) fix(900 + s * 4, 405 + s);
  const end = T0 + 630_000;
  live = liveStep(live, { type: 'pause', now: end });
  const run = finishRun(live, end);
  expect(run.distanceM).toBeGreaterThan(1609.344);
  expect(run.distanceM - run.timedM!).toBeGreaterThan(0);
  expect(recordBoard([run]).find((slot) => slot.id === 'mile')!.hit).toBeNull();
});
