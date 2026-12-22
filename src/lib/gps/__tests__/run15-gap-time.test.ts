// RUN15 (the owner, Dec 20; SPEC 12.2 "the time in the gap is not counted as moving time"): time with no
// usable fix is not moving time, from the last good fix on. A gap is still only known after GAP_SEC
// without a fix (detection), so nothing of it counts once declared; a fix that comes before that counts
// the time in between exactly as before. A cold start counts nothing before the first recorded point
// and flags no split (Grok run audit 1220-1124, MAJOR: km 1 was stored with a gap flag).
import { describe, expect, it } from 'vitest';
import { addPoint, pauseTrack, pendingMs, readTracker, resumeRun, startTracker, type RawPoint, type TrackerEvent, type TrackerState } from '..';
import { at } from './fixtures';

const SPEED = 3;

function feed(state: TrackerState, points: readonly RawPoint[]): { state: TrackerState; events: TrackerEvent[] } {
  const events: TrackerEvent[] = [];
  for (const p of points) {
    const out = addPoint(state, p);
    state = out.state;
    events.push(out.event);
  }
  return { state, events };
}
/** Running east at 3 m/s, good 5 m fixes every second, at seconds `from`..`to` (inclusive), from `east0` at `from`. */
const run = (east0: number, from: number, to: number): RawPoint[] => Array.from({ length: to - from + 1 }, (_, i) => at(east0 + SPEED * i, 0, from + i, 5));
const gapOf = (events: TrackerEvent[]) => events.flatMap((e) => (e.type === 'recorded' && e.brk?.kind === 'gap' ? [e.brk] : []));
const flagged = (s: TrackerState) => [...readTracker(s).splits.full, ...(readTracker(s).splits.partial ? [readTracker(s).splits.partial!] : [])].some((x) => x.gap);

describe('RUN15: gap time is not moving time', () => {
  it('(1) a 45 s hole mid run: none of it is moving time; dashed and bridged as before; its split flagged', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), run(0, 0, 60));
    expect(state.movingMs / 1000).toBe(60);
    const after = feed(state, run(SPEED * 105, 105, 165));
    state = after.state;
    expect(state.movingMs / 1000).toBe(120); // was 135: the first 15 s of the hole counted
    expect(state.heldMs).toBe(0); // was 15000
    const [gap] = gapOf(after.events);
    expect(gap).toMatchObject({ kind: 'gap', bridged: true });
    expect(gap!.distanceM).toBeCloseTo(SPEED * 45, 0);
    expect(state.distanceM).toBeCloseTo(SPEED * 165, 0);
    expect(flagged(state)).toBe(true);
  });

  it('(2a) cold start: one 65 m fix, 45 s of nothing, then a good fix: no time, no hold, no gap, no flag', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 65)]);
    expect(pendingMs(state, at(0, 0, 45).t!)).toBe(0); // nothing waits to be counted before the track starts
    const after = feed(state, [at(40, 0, 45, 5)]);
    state = after.state;
    expect([state.movingMs, state.heldMs, state.distanceM]).toEqual([0, 0, 0]); // was 15 s moving and held
    expect(gapOf(after.events)).toEqual([]);
    state = feed(state, run(40 + SPEED, 46, 146)).state;
    const r = readTracker(state);
    expect(r.movingSec).toBe(101); // was 116
    expect(r.averagePace!).toBeCloseTo(1 / SPEED, 2);
    expect(flagged(state)).toBe(false);
  });

  it('(2b) cold start with Pause in the wait: Pause changes nothing; time starts at the first recorded point', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 65)]);
    state = pauseTrack(state, at(0, 0, 10).t!).state;
    expect([state.movingMs, state.heldMs]).toEqual([0, 0]); // was 10 s moving
    state = resumeRun(state);
    state = feed(state, [at(40, 0, 40, 5)]).state;
    expect(state.movingMs).toBe(0); // was 10 s
    state = feed(state, run(40 + SPEED, 41, 141)).state;
    expect(readTracker(state).movingSec).toBe(101);
    expect(flagged(state)).toBe(false);
  });

  it('(2c) a point on the track, then the same 45 s hole: nothing of it counts; a gap is recorded', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 5)]);
    const after = feed(state, [at(40, 0, 45, 5)]);
    state = after.state;
    expect(state.movingMs).toBe(0); // was 15 s
    expect(gapOf(after.events)).toHaveLength(1);
    expect(state.timedM).toBe(0);
  });

  it('(3) hiccups under GAP_SEC count in full, as before (5 s and 12 s)', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), run(0, 0, 20));
    state = feed(state, run(SPEED * 25, 25, 30)).state; // a 5 s hiccup
    expect(state.movingMs / 1000).toBe(30);
    state = feed(state, run(SPEED * 42, 42, 50)).state; // a 12 s hiccup
    expect(state.movingMs / 1000).toBe(50);
    expect(state.heldMs).toBe(0);
    expect(flagged(state)).toBe(false);
  });

  it('(4) the audit case: 65 m fix, 45 s of nothing, then a clean km at 5:33/km: km 1 is unflagged with its own time', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 65), at(40, 0, 45, 5)]);
    state = feed(state, run(40 + SPEED, 46, 46 + 360)).state;
    const km1 = readTracker(state).splits.full[0]!;
    expect(km1.gap).toBe(false); // was true: "GPS gap" and no time on the finish screen and in the voice
    expect(km1.sec).toBeCloseTo(1000 / SPEED, 0);
  });
});
