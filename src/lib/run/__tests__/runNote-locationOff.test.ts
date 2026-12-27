// The words under a run that holds seconds its pace leaves out (runNote): location off at the start,
// GPS waited for under the rule before RUN15, or a saved row that cannot tell. Never a guess.
import { describe, expect, it } from 'vitest';
import type { Run } from '../../../db/types';
import { DEFAULT_RUN_SETUP } from '../goal';
import { DASHED_NOTE, DASHED_NOTE_HELD, TIMED_LIVE_MS, drawRunRoute, finishRun, liveStep, posterOf, runNote, startLive, type LiveRun } from '..';

/** After location-off timing went live (TIMED_LIVE_MS). */
const T0 = Date.UTC(2027, 0, 5, 8);
/** Before it: only the old rules could hold seconds. */
const T_OLD = Date.UTC(2026, 11, 12, 8);
const ms = (sec: number) => T0 + sec * 1000;
const at = (sec: number, m: number, accuracy = 5) => ({ lat: 48 + m / 111_320, lng: 2, t: ms(sec), accuracy });
const go = (run: LiveRun, from: number, to: number, m0 = 0) => {
  for (let s = from; s <= to; s++) run = liveStep(run, { type: 'fix', point: at(s, m0 + 3 * (s - from)), now: ms(s) });
  return run;
};
const off = () => liveStep(startLive({ id: 'n', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true }), { type: 'gps', trouble: 'denied', now: T0 });
const end = (run: LiveRun, sec: number) => finishRun(liveStep(run, { type: 'pause', now: ms(sec) }), ms(sec));
const noteOf = (row: Run) => runNote(row, drawRunRoute(row).dashed.length > 0);

const OFF = 'Location was off at the start: the first 1:35 is in your time, not in your pace.';
const OFF_CARD = 'Location was off at the start: 1:35 not in the pace';

describe('location off at the start, then on', () => {
  it('says location was off, never that it waited for GPS', () => {
    const row = end(go(off(), 95, 300), 300);
    expect(row.heldSec).toBe(95);
    expect(noteOf(row)).toEqual({ line: OFF, card: OFF_CARD });
    expect(posterOf(row, 'km', false).held).toBe(OFF_CARD);
  });

  it('with a real gap later: the caption for new runs, and never the old first 15 seconds', () => {
    const row = end(go(go(off(), 95, 200), 260, 400, 480), 400);
    expect(noteOf(row)).toEqual({ line: `${DASHED_NOTE} ${OFF}`, card: OFF_CARD });
  });

  it('a few seconds off and then a gap could be the old rule too: words true for both', () => {
    const line = noteOf(end(go(go(off(), 10, 100), 160, 300, 430), 300)).line!;
    expect(line).toMatch(/^Dashed: .* 10 s had no GPS fix: they are in your time, not in your pace\.$/);
    expect(line).not.toMatch(/moving time|first 15 seconds|waited|Location/);
  });
});

/** The same row, saved `T0 - to` earlier: every time in it moves together. */
const shifted = (row: Run, to: number): Run => {
  const d = to - row.startedAt;
  return { ...row, startedAt: to, endedAt: row.endedAt! + d, points: row.points.map(([a, b, t, c]) => [a, b, t + d, c]), gaps: row.gaps.map(([a, b]) => [a + d, b + d]) };
};

describe('location on the whole time', () => {
  /** The build live from Dec 11: nothing for 2:00, rough fixes at 2:00, 2:06 and 2:12, then good signal. It held the 12 s of those fixes. */
  const settledOld = (startedAt: number): Run => {
    const row = end(go(startLive({ id: 's', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true }), 120, 600), 600);
    return shifted({ ...row, heldSec: 12, elapsedSec: 480 }, startedAt);
  };
  const NEUTRAL = { line: '12 s had no GPS fix: they are in your time, not in your pace.', card: '12 s of the time had no GPS fix, not in the pace' };

  it('the settling seconds an old build held are never called location off', () => {
    expect(noteOf(settledOld(T_OLD))).toEqual(NEUTRAL);
  });

  it('nor when a phone still on that build saves the run after the new one went live', () => {
    expect(noteOf(settledOld(T0))).toEqual(NEUTRAL);
  });
});

describe('an old build still on a phone, its held seconds as long as the wait', () => {
  it('rough fixes far apart at the very start of the track: neutral', () => {
    let run = startLive({ id: 'f', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    for (const [sec, m] of [[28, 0], [42, 40], [56, 80]] as const) run = liveStep(run, { type: 'fix', point: at(sec, m, 60), now: ms(sec) });
    const row = end(go(run, 57, 300, 83), 300);
    const [a, b] = row.points;
    expect((b![2] - a![2]) / 1000, 'the settling fixes are the first leg').toBe(28);
    expect(noteOf({ ...row, heldSec: 28 }).line).toBe('28 s had no GPS fix: they are in your time, not in your pace.');
  });
});

describe('when location off may be said', () => {
  const row = () => end(go(off(), 95, 300), 300);

  it('from the moment it went live, and not a millisecond before (an unfinished run finished later counts by its start)', () => {
    expect(noteOf(shifted(row(), TIMED_LIVE_MS)).line).toBe(OFF);
    expect(noteOf(shifted(row(), TIMED_LIVE_MS - 1)).line).toBe('1:35 had no GPS fix: they are in your time, not in your pace.');
    expect(noteOf({ ...shifted(row(), TIMED_LIVE_MS - 1), endedAt: TIMED_LIVE_MS + 300_000 }).line).not.toContain('Location');
  });

  it('not when the run first waited 2:00 with location on: it was not off at the start', () => {
    let run = startLive({ id: 'w', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    run = liveStep(run, { type: 'gps', trouble: 'denied', now: ms(120) });
    const late = end(go(run, 215, 400), 400);
    expect(late.heldSec).toBe(95);
    expect(noteOf(late).line).toBe('1:35 had no GPS fix: they are in your time, not in your pace.');
  });

  it('a refusal a few seconds after GO (the phone asked) is still off at the start', () => {
    let run = startLive({ id: 'r', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    run = liveStep(run, { type: 'gps', trouble: 'denied', now: ms(4) });
    expect(noteOf(end(go(run, 99, 300), 300)).line).toBe(OFF);
  });
});

describe('runs saved before RUN15', () => {
  /** `lead`: seconds from GO to the first recorded point; `settle`: of those, after the first rough fix. */
  const old = (over: Partial<Run>, lead = 2, settle = 0): Run => {
    const row = end(go(startLive({ id: 'o', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true }), lead, lead + 100), lead + 100);
    return shifted({ ...row, heldSec: 15, movingSec: row.movingSec + 15, elapsedSec: row.elapsedSec + settle, ...over }, T_OLD);
  };

  it('more held than the time before the track: it was GPS, and the old words stay', () => {
    expect(noteOf(old({})).line).toBe('The first 15 s waited for a GPS fix: they are in your time, not in your pace.');
    expect(runNote(old({}), true).line).toBe(DASHED_NOTE_HELD);
    expect(noteOf(old({})).card).toBe('15 s of the time waited for GPS, not in the pace');
  });

  it('no auto pause list (before Dec 11, before location off was timed): the old words', () => {
    expect(noteOf(old({ autoPauses: undefined }, 45, 45)).line).toMatch(/^The first 15 s waited for a GPS fix/);
  });

  it('a cold start whose row cannot tell: words true for both', () => {
    expect(noteOf(old({}, 45, 45))).toEqual({ line: '15 s had no GPS fix: they are in your time, not in your pace.', card: '15 s of the time had no GPS fix, not in the pace' });
  });
});
