// PLAN 7.5: a finished run's distance, moving time and average pace against numbers worked out by
// hand, never read back from the code under test (live-4.3.test.ts compares the finished row with
// liveRow, the function that makes it).
//
// The runner goes due north, one position a second, 0.000027 degrees of latitude each time. One degree
// of latitude is 6,371,008.8 m x pi / 180 = 111,195.08 m, so:
//   one second  = 0.000027 x 111,195.08 =   3.002267 m   (a steady 3.00 m/s)
//   100 seconds =                          300.23 m
//   pace        = 1000 / 3.002267 = 333.08 s per km = 5:33 per km
// GPS distance is an estimate, so it may be 2 m off; moving time is exact.
import { describe, expect, it } from 'vitest';
import type { RawPoint } from '../../gps';
import { DEFAULT_RUN_SETUP } from '../goal';
import { liveStep, startLive, type LiveAction } from '../live';
import { finishRun, routeOf, rowPace, summaryOf } from '../summary';

const START = 1_750_000_000_000;
const STEP_DEG = 0.000027;
const fix = (sec: number, steps: number, accuracy = 5): LiveAction => ({ type: 'fix', point: { lat: 40 + steps * STEP_DEG, lng: -74, t: START + sec * 1000, accuracy } satisfies RawPoint });
/** Running from second `from` to `to`, `behind` steps short of where a runner who never stopped would be. */
const running = (from: number, to: number, behind = 0, accuracy = 5): LiveAction[] => Array.from({ length: to - from + 1 }, (_, i) => fix(from + i, from + i - behind, accuracy));
const finished = (actions: LiveAction[], endSec: number) =>
  finishRun(actions.reduce(liveStep, startLive({ id: 'by-hand', now: START, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true })), START + endSec * 1000);
const near = (got: number, want: number, within: number) => expect(Math.abs(got - want), `${got} is within ${within} of ${want}`).toBeLessThanOrEqual(within);

describe('a finished run against numbers worked out by hand', () => {
  it('a steady ten minutes', () => {
    // 600 s x 3.002267 m = 1801.36 m. 600 s / 1.80136 km = 333.08 s per km.
    const row = finished(running(0, 600), 600);
    near(row.distanceM, 1801.36, 2);
    expect(row.movingSec).toBeCloseTo(600, 3);
    expect(row.elapsedSec).toBeCloseTo(600, 3);
    near(rowPace(row)! * 1000, 333.08, 1);
    expect(summaryOf(row, 'km')).toMatchObject({ distance: '1.80', time: '10:00', pace: '5:33', splits: [{ n: 1, time: '5:33' }] });
    expect(row.gaps).toEqual([]);
  });

  it('a pause by hand: 5 minutes, a minute paused while walking on, 5 minutes', () => {
    // Running: 300 s + 300 s = 600 s, 2 x 900.68 m = 1801.36 m, so 5:33 per km again. The minute's
    // pause is in the 660 s since the start only; the 30 steps (90 m) walked in it count nowhere.
    const row = finished([...running(0, 300), { type: 'pause' }, fix(330, 315), fix(359, 330), { type: 'resume' }, ...running(360, 660, 30)], 660);
    near(row.distanceM, 1801.36, 2);
    expect(row.movingSec).toBeCloseTo(600, 3);
    expect(row.elapsedSec).toBeCloseTo(660, 3);
    near(rowPace(row)! * 1000, 333.08, 1);
    expect(summaryOf(row, 'km')).toMatchObject({ distance: '1.80', time: '10:00', pace: '5:33' });
    expect(row.gaps).toEqual([[START + 300_000, START + 360_000]]);
    expect(routeOf(row).map((p) => p.dashedFromPrev)).toEqual([false, true]);
  });

  it('a 40 s GPS gap: its straight line is distance, its time is not moving time and it stays out of the pace', () => {
    // Positions for 0 to 200 s and 240 to 440 s, the runner going on at the same speed between them.
    //   distance: 440 s x 3.002267 = 1321.00 m (the 40 s across the gap are 120.09 m of it)
    //   moving:   200 + 200 = 400 s (SPEC 12.2: the time in the gap is not counted)
    //   pace:     400 s / (1321.00 - 120.09 = 1200.91 m) = 333.08 s per km. Kilometer 1 holds the gap: no time.
    const row = finished([...running(0, 200), ...running(240, 440)], 440);
    near(row.distanceM, 1321, 2);
    expect(row.movingSec).toBeCloseTo(400, 3);
    near(rowPace(row)! * 1000, 333.08, 1);
    expect(summaryOf(row, 'km')).toMatchObject({ distance: '1.32', time: '6:40', pace: '5:33', anyGap: true, splits: [{ n: 1, time: null }] });
    expect(row.gaps).toEqual([[START + 200_000, START + 240_000]]);
    expect(routeOf(row).map((p) => p.dashedFromPrev)).toEqual([false, true]);
  });

  it('a gap of over 5 minutes adds no distance and no time', () => {
    // 0 to 200 s and 600 to 800 s: 2 x 600.45 = 1200.91 m in 400 s. Nobody knows the 400 s between.
    const row = finished([...running(0, 200), ...running(600, 800)], 800);
    near(row.distanceM, 1200.91, 2);
    expect(row.movingSec).toBeCloseTo(400, 3);
    expect(summaryOf(row, 'km')).toMatchObject({ distance: '1.20', time: '6:40', pace: '5:33' });
    expect(row.gaps).toEqual([[START + 200_000, START + 600_000]]);
  });

  it('a rough start: a guess 500 m away is dropped, three poor fixes that agree start the run', () => {
    // Second 0: 90 m accuracy (SPEC 12.3 drops worse than 65 m), 166 steps = 498 m off. Seconds 1 to 3:
    // 40 m accuracy, on the line. From second 4: 5 m. So the run is seconds 1 to 301:
    // 300 s x 3.002267 = 900.68 m, 300 s / 0.90068 km = 333.08 s per km.
    const row = finished([fix(0, 166, 90), ...running(1, 3, 0, 40), ...running(4, 301)], 301);
    near(row.distanceM, 900.68, 2);
    expect(row.movingSec).toBeCloseTo(300, 3);
    near(rowPace(row)! * 1000, 333.08, 1);
    expect(summaryOf(row, 'km')).toMatchObject({ distance: '0.90', time: '5:00', pace: '5:33', splits: [] });
    expect(row.gaps).toEqual([]);
  });
});
