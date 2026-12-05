// PLAN R6 (2): Run.gaps also holds the moves of the GPS estimate (Run.shifts, PLAN 4.4f 5). Records and
// the ghost race cut their stretches at those as if GPS was lost there, so a clean 5 km read "Not yet".
// Only a real gap (or a pause) breaks an effort (dashedGaps, as the GPX file and the map do). Across a
// shift the time goes on and the estimate's jump adds no meters, so a record is never faster than run.
import { describe, expect, it } from 'vitest';
import type { Run, RunPoint } from '../../../db/types';
import { at } from '../../gps/__tests__/fixtures';
import { toRunPoint } from '../../gps';
import { bestEffortSec, openMeters } from '../efforts';
import { ghostResult } from '../ghost';
import { recordBoard } from '../records';

/** `toM` meters east from `fromM` at `speed` m/s, a point every 10 m; times in seconds from `t0`. */
const east = (toM: number, speed: number, t0 = 0, fromM = 0): RunPoint[] =>
  Array.from({ length: toM / 10 + 1 }, (_, i) => {
    const p = at(fromM + i * 10, 0, t0 + (i * 10) / speed);
    return toRunPoint({ lat: p.lat!, lng: p.lng!, t: p.t!, accuracy: 5 });
  });

const points = east(6000, 4);
const pair = (i: number): [number, number] => [points[i]![2], points[i + 1]![2]];
const run = (patch: Partial<Run>): Run => ({
  id: 'r6', startedAt: points[0]![2], endedAt: points.at(-1)![2] + 1, type: 'free', movingSec: 1500, elapsedSec: 1500, distanceM: 6000,
  points, gaps: [], splits: [], ...patch,
});
const fiveK = (r: Run) => recordBoard([r]).find((s) => s.id === '5k')!.hit;

describe('records and estimate shifts (PLAN R6 2)', () => {
  it('a shift in the middle of a clean 6 km still gives the 5 km record', () => {
    const shift = pair(300);
    const hit = fiveK(run({ gaps: [shift], shifts: [shift] }));
    expect(hit).not.toBeNull();
    // The 10 m across the shift add no meters, so the time is the 5 km plus at most that step's time.
    expect(hit!.value).toBeGreaterThanOrEqual(5000 / 4 - 1e-6);
    expect(hit!.value).toBeLessThanOrEqual(5010 / 4 + 1e-6);
  });

  it('a real gap still breaks it', () => {
    const gap = pair(300);
    const shift = pair(450);
    expect(fiveK(run({ gaps: [gap, shift], shifts: [shift] }))).toBeNull();
  });

  it('an old run without shifts is read as before: every stored break breaks the effort', () => {
    expect(fiveK(run({ gaps: [pair(300)] }))).toBeNull();
    expect(fiveK(run({}))).not.toBeNull();
  });

  it('the estimate\'s jump across a shift is never counted as meters', () => {
    // 3 km, then the estimate jumps 500 m ahead in 2 s, then 3 km more: 6 km of real way, not 6.5.
    const before = east(3000, 4);
    const after = east(3000, 4, 3000 / 4 + 2, 3500);
    const jump: [number, number] = [before.at(-1)![2], after[0]![2]];
    const pts = [...before, ...after];
    expect(bestEffortSec(pts, [jump], 5000, [jump])).toBeCloseTo(5000 / 4 + 2, 3);
    expect(bestEffortSec(pts, [jump], 6000, [jump])).not.toBeNull();
    expect(bestEffortSec(pts, [jump], 6001, [jump])).toBeNull();
    expect(openMeters(pts, [jump], [jump])).toBeCloseTo(6000, 0);
  });

  it('the ghost race compares across a shift too', () => {
    const shift = pair(100);
    const ghost = run({ id: 'g', endedAt: 1 });
    const mine = run({ id: 'm', gaps: [shift], shifts: [shift], ghostOfRunId: 'g', endedAt: 2 });
    const result = ghostResult(mine, [ghost, mine]);
    expect(result?.atM).toBeCloseTo(6000 - 10, 0);
  });
});
