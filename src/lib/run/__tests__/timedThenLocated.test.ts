// Location is off at the start of a run and comes on later (gps/timed.ts). The time before the track
// is in the clock and in no pace and no split; time-only mode ends only when a point is recorded.
import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN_SETUP } from '../goal';
import { bestSplitIndexes, finishRun, liveMovingSec, liveNote, liveStep, parseSnapshot, readLive, restoreLive, rowPace, runCues, runVerdict, startLive, summaryOf, toSnapshot, liveRow, type LiveAction, type LiveRun, type VoiceEvent } from '..';

const T0 = 1_700_000_000_000;
const ms = (sec: number) => T0 + sec * 1000;
const at = (sec: number, m: number, accuracy = 5) => ({ lat: 48 + m / 111_194.93, lng: 2, t: ms(sec), accuracy });

/** A run with what the voice said on the way. */
function script() {
  const cues: VoiceEvent[] = [];
  let run: LiveRun = startLive({ id: 't', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  const step = (action: LiveAction) => {
    const next = liveStep(run, action);
    cues.push(...runCues(run, next));
    run = next;
  };
  return {
    cues,
    get run() {
      return run;
    },
    set run(r: LiveRun) {
      run = r;
    },
    step,
    deny: (sec: number) => step({ type: 'gps', trouble: 'denied', now: ms(sec) }),
    /** The engine's 5 s beat. */
    beats: (from: number, to: number) => {
      for (let s = from; s <= to; s += 5) step({ type: 'tick', now: ms(s) });
    },
    fix: (sec: number, m: number, accuracy?: number) => step({ type: 'fix', point: at(sec, m, accuracy), now: ms(sec) }),
    /** North at 3 m/s (5:33 a km), one position a second. */
    go: (from: number, to: number, m0 = 0) => {
      for (let s = from; s <= to; s++) step({ type: 'fix', point: at(s, m0 + 3 * (s - from)), now: ms(s) });
    },
    clock: (sec: number) => liveMovingSec(run.tracker, ms(sec)),
    end: (sec: number) => finishRun(liveStep(run, { type: 'pause', now: ms(sec) }), ms(sec)),
  };
}
const splitsSaid = (cues: VoiceEvent[]) => cues.filter((c) => c.type === 'split');

describe('location off for the first 30 s, then on', () => {
  it('kilometre 1 has its own time, may be the best split, and every total agrees', () => {
    const s = script();
    s.deny(0);
    s.beats(5, 25);
    s.go(30, 730);
    const row = s.end(730);

    expect(row.splitGaps, 'the seconds before the track are no GPS gap').toEqual([]);
    expect(row.splits).toHaveLength(2);
    expect(row.splits[0]).toBeCloseTo(333.3, 0);
    expect(row.splits[1]).toBeCloseTo(333.3, 0);
    const sum = summaryOf(row, 'km');
    expect(sum.anyGap).toBe(false);
    expect(sum.splits[0]!.time).toMatch(/^5:3[2-4]$/);
    expect(bestSplitIndexes({ splits: [330, 340], splitGaps: row.splitGaps })).toEqual([0]);

    // The clock keeps the 30 s, the pace leaves them out, and what is left is the splits and the open one.
    expect(row).toMatchObject({ movingSec: 730, heldSec: 30, gaps: [] });
    expect(rowPace(row)! * 1000).toBeCloseTo(333.3, 0);
    const { full, partial } = readLive(s.run).splits;
    expect(30 + [...full, partial!].reduce((t, x) => t + x.sec, 0)).toBeCloseTo(730, 3);

    // The voice: the clock at that moment (as the face shows it), and the kilometre's own pace.
    const [one, two] = splitsSaid(s.cues);
    expect(one).toMatchObject({ count: 1 });
    expect(one!.movingSec).toBeCloseTo(30 + row.splits[0]!, 3);
    expect(one!.paceSec).toBeCloseTo(row.splits[0]!, 3);
    expect(two!.movingSec).toBeCloseTo(30 + row.splits[0]! + row.splits[1]!, 3);
  });

  it('a real gap in the middle of kilometre 1 is still flagged', () => {
    const s = script();
    s.deny(0);
    s.beats(5, 25);
    s.go(30, 130);
    s.go(170, 500, 420);
    const row = s.end(500);
    expect(row.splitGaps).toEqual([1]);
    expect(splitsSaid(s.cues)[0]).toMatchObject({ count: 1, movingSec: null, paceSec: null });
    expect(row).toMatchObject({ movingSec: 460, heldSec: 30 });
  });
});

describe('location off, then one rough position and nothing usable after it', () => {
  /** 8:00 on the clock, then one fix good to 40 m: held while it settles, never recorded. */
  const roughAtEight = () => {
    const s = script();
    s.deny(0);
    s.beats(5, 480);
    s.fix(480, 0, 40);
    return s;
  };

  it('the clock goes on, and the saved run is time only with all of its time', () => {
    const s = roughAtEight();
    expect(s.run.points).toEqual([]);
    expect(readLive(s.run)).toMatchObject({ timeOnly: true, status: 'running' });
    expect(s.clock(500)).toBe(500);
    expect(liveNote(s.run, 'running', ms(500))?.text, 'location is on now, so it is not called off').toBe('Looking for GPS');
    s.beats(485, 540);
    const row = s.end(540);
    expect(row).toMatchObject({ movingSec: 540, elapsedSec: 540, distanceM: 0, points: [], timeOnly: true });
    expect(row.heldSec).toBeUndefined();
    expect(runVerdict(row)).toBe('time-only');
  });

  it('refused again after it: the line says so and the clock is untouched', () => {
    const s = roughAtEight();
    s.deny(490);
    expect(s.clock(500)).toBe(500);
    expect(liveNote(s.run, 'running', ms(500))?.text).toBe('Location is off · only your time is kept');
  });

  it('the app closed and opened again: the same verdict, the time away is not counted, the clock goes on', () => {
    const s = roughAtEight();
    s.beats(485, 500);
    const back = restoreLive(liveRow(s.run), parseSnapshot(JSON.stringify(toSnapshot(s.run, ms(503))), 't'), { unit: 'km', autoPause: true }, ms(900));
    expect(back.points).toEqual([]);
    s.run = back;
    expect(s.clock(900)).toBe(503);
    s.step({ type: 'resume', now: ms(910) });
    const row = s.end(920);
    expect(row).toMatchObject({ movingSec: 513, timeOnly: true });
    expect(runVerdict(row)).toBe('time-only');
  });

  it('three rough positions that agree start the track: no second is lost or counted twice', () => {
    const s = roughAtEight();
    s.fix(483, 9, 40);
    s.step({ type: 'tick', now: ms(485) });
    s.fix(486, 18, 40);
    expect(s.run.points.length).toBeGreaterThan(0);
    expect(readLive(s.run).timeOnly).toBe(false);
    expect(s.clock(486), 'the face never jumps').toBe(486);
    expect(s.run.tracker.heldMs, 'held up to the first of the three, where the line starts').toBe(480_000);
    s.go(487, 600, 21);
    const row = s.end(600);
    expect(row).toMatchObject({ movingSec: 600, heldSec: 480, splitGaps: [] });
    expect(row.timeOnly).toBeUndefined();
  });

  it('a pause while it settles starts the settling again: the pause is never counted as walked', () => {
    const s = roughAtEight();
    s.fix(482, 6, 40);
    s.step({ type: 'pause', now: ms(483) });
    s.step({ type: 'resume', now: ms(490) });
    s.fix(491, 9, 40);
    expect(s.run.points).toEqual([]);
    s.fix(493, 15, 40);
    s.fix(495, 21, 40);
    expect(s.run.points.length).toBeGreaterThan(0);
    expect(s.clock(495)).toBe(488);
  });

  it('a rough position before the refusal is not walked time either', () => {
    const s = script();
    s.fix(0, 0, 40);
    s.fix(3, 9, 40);
    s.deny(6);
    s.fix(8, 24, 40);
    expect(readLive(s.run).timeOnly).toBe(true);
    expect(s.clock(10)).toBe(4);
  });
});
