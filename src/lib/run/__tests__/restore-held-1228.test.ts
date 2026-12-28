// A run that started with location off holds the seconds before its track (gps/timed.ts). Restored
// from its row alone (the snapshot missing or from another moment), it keeps them: the row, written
// every few seconds, says how many (heldSec).
import { describe, expect, it } from 'vitest';
import type { Run } from '../../../db/types';
import { finishRun, liveMovingSec, liveRow, liveStep, parseSnapshot, readLive, restoreLive, rowPace, runNote, startLive, toSnapshot, type LiveRun } from '..';
import { DEFAULT_RUN_SETUP } from '../goal';
import { TIMED_LIVE_MS } from '../live';

const T0 = Date.UTC(2027, 0, 5, 8);
const ms = (sec: number) => T0 + sec * 1000;
const FALLBACK = { unit: 'km', autoPause: true } as const;

const start = () => startLive({ id: 'h', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
/** North at 3 m/s, one position a second. */
const go = (run: LiveRun, from: number, to: number, m0 = 0): LiveRun => {
  for (let s = from; s <= to; s++) run = liveStep(run, { type: 'fix', point: { lat: 48 + (m0 + 3 * (s - from)) / 111_194.93, lng: 2, t: ms(s), accuracy: 5 }, now: ms(s) });
  return run;
};
/** Location off at GO, on after `wait` seconds, then a run up to `to`. */
const offThenOn = (wait: number, to: number) => go(liveStep(start(), { type: 'gps', trouble: 'denied', now: T0 }), wait, to);
const text = (run: LiveRun, sec: number) => JSON.stringify(toSnapshot(run, ms(sec)));
const shift = (row: Run, d: number): Run => ({ ...row, startedAt: row.startedAt + d, points: row.points.map(([a, b, t, c]) => [a, b, t + d, c]) });

describe('restored from the row alone, 95 s before the track', () => {
  const live = offThenOn(95, 400);
  const row = liveRow(live);
  const stale = parseSnapshot(text(offThenOn(95, 300), 300), 'h');
  const cases: Array<[string, typeof stale]> = [['the snapshot is missing', null], ['the snapshot is from an earlier moment', stale]];

  it.each(cases)('%s: the clock, the pace and the splits are those before the app closed', (_, snapshot) => {
    const back = restoreLive(row, snapshot, FALLBACK, ms(900));
    expect(liveMovingSec(back.tracker, ms(900))).toBe(400);
    expect(back.tracker.heldMs).toBe(95_000);
    const [was, is] = [readLive(live), readLive(back)];
    expect(is.distanceM).toBeCloseTo(was.distanceM, 0);
    expect(is.averagePace! * 1000).toBeCloseTo(was.averagePace! * 1000, 0);
    expect(is.averagePace! * 1000).toBeCloseTo(333.3, 0);
    expect(liveRow(back).heldSec, 'and the next save keeps them').toBe(95);
  });

  it.each(cases)('%s: run on and ended, the saved run has all of its time and the note', (_, snapshot) => {
    let back = liveStep(restoreLive(row, snapshot, FALLBACK, ms(900)), { type: 'resume', now: ms(900) });
    back = go(back, 905, 1205, 915);
    const done = finishRun(liveStep(back, { type: 'pause', now: ms(1205) }), ms(1205));
    expect(done).toMatchObject({ movingSec: 700, heldSec: 95 });
    expect(done.splits[0], 'kilometre 1 has its own time').toBeCloseTo(333.3, 0);
    expect(rowPace(done)! * 1000).toBeCloseTo(333.3, 0);
    expect(runNote(done, false).line).toBe('Location was off at the start: the first 1:35 is in your time, not in your pace.');
  });
});

describe('what the row does not prove is not added', () => {
  it('a run with no held time comes back as before', () => {
    const live = go(start(), 0, 300);
    const row = liveRow(live);
    expect(row.heldSec).toBeUndefined();
    const back = restoreLive(row, null, FALLBACK, ms(900));
    expect(back.tracker).toMatchObject({ movingMs: 300_000, heldMs: 0 });
    expect(liveRow(back).heldSec).toBeUndefined();
  });

  it('a run from before location-off timing (its held seconds were a GPS gap) comes back as before', () => {
    const old = shift(liveRow(offThenOn(95, 400)), TIMED_LIVE_MS - 1 - T0);
    expect(restoreLive(old, null, FALLBACK).tracker).toMatchObject({ movingMs: 305_000, heldMs: 0 });
  });

  it.each([Number.NaN, -5, Infinity, '95'])('a broken value (%s) adds nothing', (heldSec) => {
    const row = { ...liveRow(offThenOn(95, 400)), heldSec: heldSec as number };
    expect(restoreLive(row, null, FALLBACK).tracker).toMatchObject({ movingMs: 305_000, heldMs: 0 });
  });
});

describe('more held time than the row can hold is a broken value', () => {
  // 95 s held, then 305 s of track: 400 s on the clock, restored 900 s after GO.
  const row = liveRow(offThenOn(95, 400));
  const heldOf = (patch: Partial<Run>, now: number | undefined = ms(900)) => restoreLive({ ...row, ...patch }, null, FALLBACK, now);

  it.each([
    ['more than the clock it is part of', { heldSec: 400.001 }],
    ['far more', { heldSec: 5000 }],
    ['a number too large to count with', { heldSec: 1e308 }],
    ['the clock broken with it', { heldSec: 5000, movingSec: 5305 }],
    ['both too large to count with', { heldSec: 1e308, movingSec: 1e308 }],
  ])('%s: restored with no held time and no note', (_, patch) => {
    const back = heldOf(patch);
    expect(back.tracker).toMatchObject({ movingMs: 305_000, heldMs: 0 });
    expect(runNote(finishRun(back, ms(900)), false).line).toBeNull();
  });
  it('too large to count with, and no time of now to hold it against: still nothing', () => {
    expect(restoreLive({ ...row, heldSec: 1e308, movingSec: 1e308 }, null, FALLBACK).tracker).toMatchObject({ movingMs: 305_000, heldMs: 0 });
  });
  it('the whole clock held is right: the track has only just begun', () => {
    const first = liveRow(offThenOn(95, 95));
    expect(first).toMatchObject({ movingSec: 95, heldSec: 95 });
    expect(restoreLive(first, null, FALLBACK, ms(95)).tracker).toMatchObject({ movingMs: 95_000, heldMs: 95_000 });
  });
});

it('a snapshot that fits is used as it is', () => {
  const live = offThenOn(95, 400);
  const back = restoreLive(liveRow(live), parseSnapshot(text(live, 400), 'h'), FALLBACK, ms(900));
  expect(back.tracker).toMatchObject({ movingMs: 400_000, heldMs: 95_000 });
});
