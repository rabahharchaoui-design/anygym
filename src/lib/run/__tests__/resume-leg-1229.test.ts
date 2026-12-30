// The way off the standing spot after an auto pause has its seconds (gps leaving.ts). Before, its meters
// counted without time: a pace that did not fit the distance and time beside it, and a kilometer
// that came out too fast, was marked Best and was said by the voice.
import { describe, expect, it } from 'vitest';
import { AUTO_PAUSE_SEC, clockStopped } from '../../gps';
import { makeTrace, matrix } from '../../../../tests/fixtures/gps/traces';
import { replay } from '../../../../tests/fixtures/gps/replay';
import { at, T0 } from '../../gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../goal';
import { FIX_LAG_MS, liveStep, readLive, startLive, type LiveRun } from '../live';
import { parseSnapshot, restoreLive, toSnapshot, liveRow } from '../snapshot';
import { bestSplitIndexes, rowPace, summaryOf } from '../summary';
import { runCues } from '../voice/events';
import { runStops, stopFixes, type StopPlan } from './stopRuns';

const KINDS = [
  { every: 1, speed: false },
  { every: 1, speed: true },
  { every: 5, speed: false },
  { every: 5, speed: true },
];
const KM_SEC = 1000 / 3;

/** The run, what the voice said at each kilometer, and the standing the clock counted before each auto pause. */
function told(plan: StopPlan) {
  const said: Array<{ clock: number | null; pace: number | null }> = [];
  let stoodSec = 0;
  let stops = 0;
  const run = runStops(plan, (a, b) => {
    for (const e of runCues(a, b)) if (e.type === 'split') said.push({ clock: e.movingSec, pace: e.paceSec });
    if (clockStopped(b.tracker) && !clockStopped(a.tracker)) stoodSec = readLive(b).movingSec - plan.stops[stops++]! / 3;
  });
  return { ...run, said, stoodSec };
}

describe('the way off an auto pause has its time', () => {
  for (const kind of KINDS) {
    const name = `a fix every ${kind.every} s, ${kind.speed ? 'with' : 'without'} the phone's speed`;

    it(`180 m, a 30 s stop, 180 m: distance, time and pace agree (${name})`, () => {
      const { row, untimedM, runSec, stoodSec } = told({ meters: 360, stops: [180], ...kind });
      expect(untimedM).toBeCloseTo(0, 6);
      expect(rowPace(row)).toBeCloseTo(row.movingSec / row.distanceM, 9);
      // The running, the seconds before the stop was seen, at most 2 s short, never the 30 s stand.
      expect(row.movingSec).toBeGreaterThanOrEqual(runSec + stoodSec - 2);
      expect(row.movingSec).toBeLessThanOrEqual(runSec + stoodSec + kind.every);
    });

    it(`ten stops in 5 km: no meter is left without time (${name})`, () => {
      const { row, untimedM } = told({ meters: 5000, stops: Array.from({ length: 10 }, (_, i) => 250 + 450 * i), ...kind });
      expect(untimedM).toBeCloseTo(0, 6);
      expect(rowPace(row)).toBeCloseTo(row.movingSec / row.distanceM, 9);
      expect(row.splitGaps).toEqual([]);
      for (const sec of row.splits) expect(sec).toBeGreaterThan(KM_SEC);
    });

    it(`5 km with one stop: the kilometer that holds it is not Best (${name})`, () => {
      for (const stop of [1500, 1509]) {
        const { row } = told({ meters: 5000, stops: [stop], ...kind });
        expect(row.splits[1]!).toBeGreaterThan(KM_SEC + 3);
        expect(bestSplitIndexes(row)).toEqual([0, 2, 3]);
      }
    });

    it(`2.2 km: the clock said at the kilometer with the stop is the true one within 2 s (${name})`, () => {
      const { said, stoodSec } = told({ meters: 2200, stops: [1500], ...kind });
      expect(said).toHaveLength(2);
      expect(Math.abs(said[0]!.clock! - KM_SEC)).toBeLessThan(0.1);
      expect(stoodSec).toBeLessThanOrEqual(AUTO_PAUSE_SEC + kind.every);
      expect(Math.abs(said[1]!.clock! - (2 * KM_SEC + stoodSec))).toBeLessThan(2.05);
    });
  }
});

describe('no fix shows the moment of leaving', () => {
  it('fixes lost for 12 s (no GPS gap): the leg is timed by the runner\'s own speed, nothing is flagged', () => {
    // Standing from 8:20 to 8:50; no fix from 8:46 to 8:56, so none says when the runner left.
    const { row, untimedM, said, stoodSec } = told({ meters: 3200, stops: [1500], lost: (sec) => sec > 525 && sec < 537 });
    expect(untimedM).toBeCloseTo(0, 6);
    expect(row.splitGaps).toEqual([]);
    expect(summaryOf(row, 'km').anyGap).toBe(false);
    expect(row.splits[1]!).toBeGreaterThan(KM_SEC + 3);
    expect(Math.abs(said[1]!.clock! - (2 * KM_SEC + stoodSec))).toBeLessThan(2);
  });

  it('a run saved by an older build, without its last fixes or where its clock stood: the way at the run\'s speed', () => {
    const { fixes } = stopFixes({ meters: 1200, stops: [600] });
    let live = startLive({ id: 'old', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    for (const point of fixes.slice(0, 225)) live = liveStep(live, { type: 'fix', point });
    const before = readLive(live);
    expect(before.status).toBe('auto-paused');
    const { trail: _t, clockTo: _c, ...tracker } = live.tracker;
    const next = liveStep({ ...live, tracker }, { type: 'fix', point: { ...at(606, 0, 232), speed: 3 } });
    const [m, sec] = [readLive(next).distanceM - before.distanceM, readLive(next).movingSec - before.movingSec];
    expect(readLive(next).status).toBe('running');
    expect(sec).toBeCloseTo(m * (before.movingSec / before.distanceM), 6);
    expect(next.tracker.splits.open.gap).toBe(false);
  });

  it('a stop in the first 50 m, before the run has an average: the leg still has its time', () => {
    for (const kind of KINDS) {
      const { row, untimedM, runSec } = told({ meters: 300, stops: [40], ...kind });
      expect(untimedM).toBeCloseTo(0, 6);
      expect(row.movingSec).toBeGreaterThan(runSec);
      expect(row.movingSec).toBeLessThan(runSec + AUTO_PAUSE_SEC + 2 * kind.every);
    }
  });
});

describe('the clock never counts a second twice', () => {
  const stand = stopFixes({ meters: 360, stops: [180], speed: true }).fixes;
  const start = () => startLive({ id: 'late', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });

  it('fixes that arrive late: what the face had shown past the stop is not added again', () => {
    // Every fix reaches the app 3 s late, and the runner is off 1 s after the stop was seen.
    let live: LiveRun = start();
    for (const point of stand.slice(0, 68)) live = liveStep(live, { type: 'fix', point, now: point.t! + 3000 });
    expect(readLive(live).status).toBe('auto-paused');
    const shown = readLive(live).movingSec;
    expect(shown).toBeGreaterThan(67);
    live = liveStep(live, { type: 'fix', point: { ...at(183, 0, 68), speed: 3 }, now: T0 + 71_000 });
    // The second from 1:07 to 1:08 is one of the three the face had shown already.
    expect(readLive(live)).toMatchObject({ status: 'running', movingSec: shown });
  });

  it('auto pause switched on while standing: the time already counted is not added again', () => {
    let live = liveStep(start(), { type: 'auto-pause', on: false });
    const { fixes } = stopFixes({ meters: 360, stops: [180] });
    // Off the spot since 1:30, not seen yet at 1:34: the clock (auto pause off) counted all of it.
    for (const point of fixes.slice(0, 95)) live = liveStep(live, { type: 'fix', point });
    expect(readLive(live)).toMatchObject({ standing: true, movingSec: 94 });
    live = liveStep(live, { type: 'auto-pause', on: true });
    for (const point of fixes.slice(95, 97)) live = liveStep(live, { type: 'fix', point });
    expect(readLive(live)).toMatchObject({ status: 'running', standing: false, movingSec: 96 });
  });

  it('over the light traces the clock stays within the time that passed, live and restored', () => {
    for (const spec of matrix([1, 2, 3]).filter((s) => s.scenario === 'light')) {
      const { run } = replay(makeTrace(spec));
      const r = readLive(run);
      expect(r.movingSec * 1000).toBeLessThanOrEqual(r.elapsedSec * 1000 + FIX_LAG_MS);
      expect(run.tracker.heldMs).toBeLessThanOrEqual(run.tracker.movingMs);
    }
  });

  it('closed and restored during the stop, then resumed: the same numbers as the snapshot, no leg across', () => {
    let live = start();
    for (const point of stand.slice(0, 80)) live = liveStep(live, { type: 'fix', point });
    const text = JSON.stringify(toSnapshot(live, T0 + 79_000));
    const back = restoreLive(liveRow(live), parseSnapshot(text, 'late'), { unit: 'km', autoPause: true }, T0 + 200_000);
    expect(readLive(back)).toMatchObject({ status: 'paused', movingSec: readLive(live).movingSec, distanceM: readLive(live).distanceM });
  });
});
