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
