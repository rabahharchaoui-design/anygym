// RUN15 (the owner, Dec 20; SPEC 12.2): gap time is not moving time, so a new run holds no seconds:
// its Time, Distance and Pace agree, and the Dec 20 line about held seconds never shows for it. Older
// saved runs keep theirs (runNote-1220 covers them).
import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN_SETUP } from '../goal';
import { DASHED_NOTE, drawRunRoute, finishRun, liveStep, posterOf, rowPace, runNote, startLive, summaryOf, type LiveRun } from '..';

const T0 = 1_700_000_000_000;
const at = (sec: number, m: number, accuracy = 5) => ({ lat: 48 + m / 111_320, lng: 2, t: T0 + sec * 1000, accuracy });
const fixes = (run: LiveRun, from: number, to: number, m0: number) => {
  for (let s = from; s <= to; s++) run = liveStep(run, { type: 'fix', point: at(s, m0 + 3 * (s - from)), now: T0 + s * 1000 });
  return run;
};
const begin = () => startLive({ id: 'n', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });

describe('RUN15: new runs hold no seconds', () => {
  it('the cold start of the Dec 20 audits: no held seconds, no note, the three numbers agree', () => {
    let run = liveStep(begin(), { type: 'fix', point: at(0, 0, 65), now: T0 });
    run = fixes(run, 45, 146, 40);
    const row = finishRun(liveStep(run, { type: 'pause', now: T0 + 146_000 }), T0 + 146_000);
    expect(row.heldSec ?? 0).toBe(0);
    expect(row.movingSec).toBe(101);
    expect(summaryOf(row, 'km').time).toBe('1:41');
    expect(rowPace(row)).toBeCloseTo(row.movingSec / row.distanceM, 6);
    expect(runNote(row, drawRunRoute(row).dashed.length > 0)).toEqual({ line: null, card: null });
    expect(posterOf(row, 'km', false).held).toBeNull();
  });

  it('a mid-run 45 s gap: no held seconds; the dashed caption says neither a gap nor a pause adds time', () => {
    let run = fixes(begin(), 0, 60, 0);
    run = fixes(run, 105, 165, 315);
    const row = finishRun(liveStep(run, { type: 'pause', now: T0 + 165_000 }), T0 + 165_000);
    expect(row.heldSec ?? 0).toBe(0);
    expect(row.movingSec).toBe(120);
    expect(drawRunRoute(row).dashed.length).toBeGreaterThan(0);
    expect(runNote(row, true).line).toBe(DASHED_NOTE);
    expect(runNote(row, true).card).toBeNull();
  });
});
