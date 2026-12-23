// Weekly minors 3 (Grok run audit 1223-1229): a run started indoors gets one rough fix (50 to 65 m),
// then nothing. The track has not started (that fix only begins the settle chain), so the screen keeps
// saying it is looking for GPS, and the map dot goes once that fix is older than GAP_SEC. Words and
// dot only: the clock, moving time and the gap rule are pinned unchanged.
import { describe, expect, it } from 'vitest';
import { GAP_SEC, readTracker } from '../../gps';
import { liveHere, liveMovingMs, liveNote, liveStep, msToNextFace, startLive, type LiveRun } from '..';
import { DEFAULT_RUN_SETUP } from '../goal';

const T0 = 1_700_000_000_000;
const rough = (sec: number, accuracy = 55) => ({ lat: 48, lng: 2, t: T0 + sec * 1000, accuracy });
const start = (): LiveRun => startLive({ id: 'r', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
const roughStart = (accuracy = 55): LiveRun => liveStep(start(), { type: 'fix', point: rough(1, accuracy), now: T0 + 1000 });
const note = (run: LiveRun, nowSec: number) => liveNote(run, readTracker(run.tracker).status, T0 + nowSec * 1000);

describe('one rough fix, then silence (minors 3)', () => {
  it('keeps saying Looking for GPS while the track has not started', () => {
    for (const acc of [50, 55, 65]) {
      const run = roughStart(acc);
      expect(note(run, 2), `${acc} m`).toEqual({ tone: 'wait', text: 'Looking for GPS' });
      expect(note(run, 1 + 3 * GAP_SEC), `${acc} m, long after`).toEqual({ tone: 'wait', text: 'Looking for GPS' });
    }
  });

  it('the dot shows that fix while it is fresh, and goes once it is older than GAP_SEC', () => {
    const run = roughStart();
    expect(liveHere(run, T0 + 2000)).not.toBeNull();
    expect(liveHere(run, T0 + 1000 + GAP_SEC * 1000 + 1)).toBeNull();
  });

  it('the screen wakes once at that moment (so the dot goes), and not again', () => {
    const run = roughStart();
    expect(msToNextFace(run.tracker, T0 + 2000, run.here!.t)).toBe(GAP_SEC * 1000 - 1000 + 1);
    expect(msToNextFace(run.tracker, T0 + 1000 + GAP_SEC * 1000 + 1, run.here!.t)).toBeNull();
  });

  it('the clock is unchanged: no moving time before the track starts, however long the wait', () => {
    const run = roughStart();
    expect(liveMovingMs(run.tracker, T0 + 2000)).toBe(0);
    expect(liveMovingMs(run.tracker, T0 + 60_000)).toBe(0);
    expect(readTracker(run.tracker).movingSec).toBe(0);
  });

  it('once the track starts and positions flow, the line is clear again', () => {
    let run = start();
    for (let s = 0; s <= 10; s += 2) run = liveStep(run, { type: 'fix', point: { lat: 48 + (s * 3) / 111_320, lng: 2, t: T0 + s * 1000, accuracy: 5 }, now: T0 + s * 1000 });
    expect(note(run, 11)).toBeNull();
  });
});
