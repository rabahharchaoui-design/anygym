// The words under a run that holds seconds its pace leaves out (runNote): location off at the start,
// GPS waited for under the rule before RUN15, or a saved row that cannot tell. Never a guess.
import { describe, expect, it } from 'vitest';
import type { Run } from '../../../db/types';
import { DEFAULT_RUN_SETUP } from '../goal';
import { DASHED_NOTE, DASHED_NOTE_HELD, drawRunRoute, finishRun, liveStep, posterOf, runNote, startLive, type LiveRun } from '..';

const T0 = 1_700_000_000_000;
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

describe('runs saved before RUN15', () => {
  /** `lead`: seconds from GO to the first recorded point; `settle`: of those, after the first rough fix. */
  const old = (over: Partial<Run>, lead = 2, settle = 0): Run => {
    const row = end(go(startLive({ id: 'o', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true }), lead, lead + 100), lead + 100);
    return { ...row, heldSec: 15, movingSec: row.movingSec + 15, elapsedSec: row.elapsedSec + settle, ...over };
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
