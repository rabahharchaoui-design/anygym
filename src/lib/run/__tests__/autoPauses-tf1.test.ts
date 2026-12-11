// TF1 DECISION Dec 11: auto pause time never counts in a best effort or the ghost. New runs save
// where the clock stood (Run.autoPauses) and the effort math breaks there; an old row without that
// list whose clock stood is left out of records and ghost races. Exact numbers on synthetic tracks.
import { describe, expect, it } from 'vitest';
import type { Run, RunPoint } from '../../../db/types';
import { METERS_PER_MILE } from '../../gps';
import { at, T0 } from '../../gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../goal';
import { bestEffortSec, openMeters, timeFromStartSec } from '../efforts';
import { ghostResult } from '../ghost';
import { liveStep, startLive, type LiveRun } from '../live';
import { effortsWithheld, STOOD_TOLERANCE_SEC, stoodSec } from '../pausedOld';
import { recordBoard, recordMoments } from '../records';
import { finishRun } from '../summary';

const pt = (m: number, sec: number): RunPoint => {
  const p = at(m, 0, sec);
  return [p.lat!, p.lng!, p.t!, p.accuracy!];
};
const t = (sec: number) => T0 + sec * 1000;

/** 4 m/s from 0 to `a` s, the clock stood from `a` to `b` (4 m walked off the spot), 4 m/s to `c`. */
function track(a: number, b: number, c: number): RunPoint[] {
  const out: RunPoint[] = [];
  for (let s = 0; s <= a; s++) out.push(pt(s * 4, s));
  for (let s = b; s <= c; s++) out.push(pt(a * 4 + 4 + (s - b) * 4, s));
  return out;
}

describe('efforts break at a saved auto pause', () => {
  const points = track(300, 480, 780); // 1200 m, a 180 s stand, 1200 m more
  const paused: Array<[number, number]> = [[t(300), t(480)]];

  it('no mile spans the pause; a km inside one stretch is timed exactly', () => {
    // Without the saved pause a mile is "run" across the stand, its 180 s included (the old bug).
    expect(bestEffortSec(points, [], METERS_PER_MILE)!).toBeGreaterThan(560);
    expect(bestEffortSec(points, [], METERS_PER_MILE, [], paused)).toBeNull();
    expect(bestEffortSec(points, [], 1000, [], paused)!).toBeCloseTo(250, 1);
  });

  it('the ghost reads only the stretch before the pause', () => {
    expect(openMeters(points, [], [], paused)).toBeCloseTo(1200, 0);
    expect(timeFromStartSec(points, [], 1000, [], paused)!).toBeCloseTo(250, 1);
    expect(timeFromStartSec(points, [], 1500, [], paused)).toBeNull();
  });

  it('a pause on the same step as a move of the estimate still breaks it', () => {
    const pair: [number, number] = [t(300), t(480)];
    expect(bestEffortSec(points, [pair], METERS_PER_MILE, [pair])!).toBeGreaterThan(560);
    expect(bestEffortSec(points, [pair], METERS_PER_MILE, [pair], [pair])).toBeNull();
  });
});

describe('the live run saves where the clock stood', () => {
  const fix = (run: LiveRun, m: number, s: number) => liveStep(run, { type: 'fix', point: at(m, 0, s) });
  const start = (autoPause: boolean) => startLive({ id: 'r', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause });
  const runStand = (autoPause: boolean, end: (r: LiveRun) => LiveRun): LiveRun => {
    let r = start(autoPause);
    for (let s = 0; s <= 100; s++) r = fix(r, s * 4, s);
    for (let s = 101; s <= 200; s++) r = fix(r, 400, s);
    r = end(r);
    for (let s = 1; s <= 50; s++) r = fix(r, 400 + s * 4, 200 + s);
    return r;
  };

  it('a run that never stood saves an empty list (a new row, never withheld)', () => {
    let r = start(true);
    for (let s = 0; s <= 100; s++) r = fix(r, s * 4, s);
    const row = finishRun(r, t(100));
    expect(row.autoPauses).toEqual([]);
    expect(effortsWithheld(row)).toBe(false);
  });

  /** One saved pause: a step between two consecutive points of the track, around the stand (100 to 200 s). */
  const spansStand = (r: LiveRun) => {
    expect(r.autoPauses).toHaveLength(1);
    const [a, b] = r.autoPauses![0]!;
    expect(a).toBeGreaterThanOrEqual(t(100));
    expect(a).toBeLessThanOrEqual(t(110)); // where the clock stopped: the 4 m rule needs a few seconds
    expect(b).toBeGreaterThanOrEqual(t(201));
    expect(b).toBeLessThanOrEqual(t(210));
    const i = r.points.findIndex((p) => p.t === a);
    expect(r.points[i + 1]!.t).toBe(b);
  };

  it('moving again after an auto pause saves the step across it', () => {
    spansStand(runStand(true, (x) => x));
  });

  it('Resume tapped while auto paused, or auto pause switched off, saves it too', () => {
    spansStand(runStand(true, (x) => liveStep(x, { type: 'resume' })));
    spansStand(runStand(true, (x) => liveStep(x, { type: 'auto-pause', on: false })));
  });

  it('auto pause off: the clock never stood, nothing is saved', () => {
    expect(runStand(false, (x) => x).autoPauses).toEqual([]);
  });

  it('a pause by hand is a break already, not an auto pause', () => {
    const r = runStand(true, (x) => liveStep(liveStep(x, { type: 'pause', now: t(200) }), { type: 'resume' }));
    expect(r.autoPauses).toEqual([]);
  });
});

describe('old rows: withheld when the clock stood for an auto pause', () => {
  const base = (patch: Partial<Run>): Run => ({
    id: 'old',
    startedAt: T0,
    endedAt: t(1180),
    type: 'free',
    movingSec: 1000,
    elapsedSec: 1180,
    distanceM: 4004,
    points: track(500, 680, 1180), // 2000 m, a 180 s stand, 2000 m more
    gaps: [],
    splits: [],
    ...patch,
  });

  it('stood seconds: continuous time less the moving time that had distance', () => {
    expect(stoodSec(base({}))).toBeCloseTo(180, 6);
    expect(stoodSec(base({ movingSec: 1180 }))).toBeCloseTo(0, 6);
    // A pause by hand (in gaps) explains the time; so does a GPS gap with its first seconds held.
    expect(stoodSec(base({ gaps: [[t(500), t(680)]] }))).toBeCloseTo(0, 6);
    expect(stoodSec(base({ gaps: [[t(500), t(680)]], movingSec: 1015, heldSec: 15 }))).toBeCloseTo(0, 6);
    expect(stoodSec(base({ movingSec: 1180 - STOOD_TOLERANCE_SEC }))).toBeCloseTo(STOOD_TOLERANCE_SEC, 6);
  });

  it('an old row that auto paused sets no fastest mile; the same run saved today does', () => {
    const old = base({});
    expect(effortsWithheld(old)).toBe(true);
    const board = recordBoard([old]);
    expect(board.find((s) => s.id === 'mile')!.hit).toBeNull();
    expect(board.find((s) => s.id === 'long')!.hit!.value).toBe(4004);
    expect(recordMoments(old, [old], 'km').map((m) => m.title)).toEqual(['Longest run']);

    const fresh = base({ autoPauses: [[t(500), t(680)]] });
    expect(effortsWithheld(fresh)).toBe(false);
    expect(recordBoard([fresh]).find((s) => s.id === 'mile')!.hit!.value).toBeCloseTo(METERS_PER_MILE / 4, 1);
  });

  it('an old row with no auto pause keeps its records, inside the tolerance too', () => {
    for (const movingSec of [1180, 1180 - STOOD_TOLERANCE_SEC]) {
      const kept = base({ movingSec });
      expect(effortsWithheld(kept)).toBe(false);
      expect(recordBoard([kept]).find((s) => s.id === 'mile')!.hit).not.toBeNull();
    }
  });

  it('no ghost result with an old auto paused row on either side', () => {
    const ghost = base({ id: 'g', movingSec: 1180 });
    const old = base({ ghostOfRunId: 'g' });
    expect(ghostResult(old, [ghost, old])).toBeNull();
    expect(ghostResult({ ...ghost, id: 'n', ghostOfRunId: 'old' }, [old, ghost])).toBeNull();
    expect(ghostResult({ ...ghost, id: 'n', ghostOfRunId: 'g' }, [ghost])).not.toBeNull();
  });
});
