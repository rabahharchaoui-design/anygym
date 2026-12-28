// A run still on time only (location never came on) has no track to replay. Restored without its
// snapshot, or with one from another moment, its clock is the one its row holds: the row says both
// that only the time was kept (timeOnly) and how much (movingSec).
import { describe, expect, it } from 'vitest';
import type { Run } from '../../../db/types';
import { finishRun, liveMovingSec, liveRow, liveStep, parseSnapshot, readLive, restoreLive, runVerdict, startLive, toSnapshot, type LiveRun } from '..';
import { DEFAULT_RUN_SETUP } from '../goal';
import { TIMED_LIVE_MS } from '../live';

const T0 = Date.UTC(2027, 0, 5, 8);
const ms = (sec: number) => T0 + sec * 1000;
const FALLBACK = { unit: 'km', autoPause: true } as const;

const start = () => startLive({ id: 'o', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
/** Location off at GO, the engine's 5 s beat up to `to`. */
const timed = (to: number): LiveRun => {
  let run = liveStep(start(), { type: 'gps', trouble: 'denied', now: T0 });
  for (let s = 5; s <= to; s += 5) run = liveStep(run, { type: 'tick', now: ms(s) });
  return run;
};
const snap = (run: LiveRun, sec: number) => parseSnapshot(JSON.stringify(toSnapshot(run, ms(sec))), 'o');
const go = (run: LiveRun, from: number, to: number): LiveRun => {
  for (let s = from; s <= to; s++) run = liveStep(run, { type: 'fix', point: { lat: 48 + (3 * (s - from)) / 111_194.93, lng: 2, t: ms(s), accuracy: 5 }, now: ms(s) });
  return run;
};

describe.each([
  ['the snapshot is missing', null],
  ['the snapshot is from an earlier moment', snap(timed(300), 303)],
  ['the snapshot is from before location was refused', snap(start(), 0)],
])('%s', (_, snapshot) => {
  const row = liveRow(timed(500));
  const back = () => restoreLive(row, snapshot, FALLBACK, ms(900));

  it('the clock comes back as the row holds it, paused, and the next save writes the same', () => {
    expect(row).toMatchObject({ movingSec: 500, timeOnly: true, points: [] });
    expect(liveMovingSec(back().tracker, ms(900))).toBe(500);
    expect(readLive(back())).toMatchObject({ status: 'paused', timeOnly: true, distanceM: 0, averagePace: null, currentPace: null });
    expect(liveRow(back())).toEqual(row);
  });

  it('it goes on from Resume, the time away is not counted, and the saved run is time only', () => {
    let run = liveStep(back(), { type: 'resume', now: ms(910) });
    expect(liveMovingSec(run.tracker, ms(915))).toBe(505);
    run = liveStep(run, { type: 'gps', trouble: 'denied', now: ms(916) });
    const done = finishRun(liveStep(run, { type: 'pause', now: ms(920) }), ms(920));
    expect(done).toMatchObject({ movingSec: 510, elapsedSec: 920, timeOnly: true });
    expect(runVerdict(done)).toBe('time-only');
  });

  it('location comes on after it: that time is held before the track', () => {
    const run = go(liveStep(back(), { type: 'resume', now: ms(910) }), 920, 1020);
    const done = finishRun(liveStep(run, { type: 'pause', now: ms(1020) }), ms(1020));
    expect(done).toMatchObject({ movingSec: 610, heldSec: 510 });
    expect(done.timeOnly).toBeUndefined();
  });
});

it('a snapshot of the same save is used as it is, with the seconds up to it', () => {
  const run = timed(500);
  expect(liveMovingSec(restoreLive(liveRow(run), snap(run, 503), FALLBACK, ms(900)).tracker, ms(900))).toBe(503);
});

describe('what the row does not prove is not shown', () => {
  const ZERO = { movingMs: 0, heldMs: 0 };
  const from = (row: Run) => restoreLive(row, null, FALLBACK, ms(900)).tracker;

  it('a run waiting for GPS comes back as before', () => {
    expect(from(liveRow(start()))).toMatchObject(ZERO);
    expect(from(liveRow(start())).timedAt).toBeUndefined();
  });
  it('a row that does not say only the time was kept comes back as before', () => {
    const { timeOnly: _, ...row } = liveRow(timed(500));
    expect(from(row)).toMatchObject(ZERO);
  });
  it('a run from before location-off timing went live comes back as before', () => {
    const t = from({ ...liveRow(timed(500)), startedAt: TIMED_LIVE_MS - 1 });
    expect(t).toMatchObject(ZERO);
    expect(t.timedAt).toBeUndefined();
  });
  it.each([906, 1e9, 1e308])('more time than has passed since GO (%s s, 900 s after it) adds nothing', (movingSec) => {
    const t = from({ ...liveRow(timed(500)), movingSec });
    expect(t).toMatchObject(ZERO);
    expect(t.timedAt).toBeUndefined();
  });
  it('opened again at once, the phone clock a moment behind: all of its time', () => {
    const row = liveRow(timed(500));
    for (const now of [500, 497]) expect(restoreLive(row, null, FALLBACK, ms(now)).tracker.movingMs).toBe(500_000);
  });
  it.each([Number.NaN, -5, Infinity, '95', 0])('a broken or empty time (%s) adds nothing', (movingSec) => {
    const t = from({ ...liveRow(timed(500)), movingSec: movingSec as number });
    expect(t).toMatchObject(ZERO);
    expect(t.timedAt).toBeUndefined();
  });
});
