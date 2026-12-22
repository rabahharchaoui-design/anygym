// Grok run audit 1219-1511 (MAJOR): a cold start whose first fix is worse than MAX_ACCURACY_M is not on
// the track yet, and the settle branch added the WHOLE wait until the next fix to moving time. The clock
// on the screen stops growing at GAP_SEC (pendingMs, PLAN 4.4a "time on hold"), so it jumped; a pause in
// that wait was counted too. The rules every other hole follows: a hole over GAP_SEC credits only its
// first GAP_SEC (held: kept out of every pace), a pause by hand never counts, nothing is counted twice,
// and nothing measured from a fix that never joined the track counts as distance.
import { describe, expect, it } from 'vitest';
import { addPoint, pauseTrack, pendingMs, readTracker, resumeRun, startTracker, type RawPoint, type TrackerEvent, type TrackerState } from '..';
import { at, T0 } from './fixtures';

const SPEED = 3;
const clock = (s: TrackerState, sec: number) => (s.movingMs + pendingMs(s, T0 + sec * 1000)) / 1000;

function feed(state: TrackerState, points: readonly RawPoint[]): { state: TrackerState; events: TrackerEvent[] } {
  const events: TrackerEvent[] = [];
  for (const p of points) {
    const out = addPoint(state, p);
    state = out.state;
    events.push(out.event);
  }
  return { state, events };
}
/** Running east at 3 m/s from `east` meters, good 5 m fixes every second from `fromSec` to `toSec`. */
const run = (east: number, fromSec: number, toSec: number): RawPoint[] => Array.from({ length: toSec - fromSec + 1 }, (_, i) => at(east + SPEED * (i + 1), 0, fromSec + i + 1, 5));
const gapped = (events: TrackerEvent[]) => events.some((e) => e.type === 'recorded' && e.brk?.kind === 'gap');

describe('cold start wait (Grok run audit 1219-1511)', () => {
  it('(a) one 65 m fix, no fix for 45 s, then a 5 m fix 40 m away: the clock stays at 0:15', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 65)]);
    expect(clock(state, 45)).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    const after = feed(state, [at(40, 0, 45, 5)]);
    state = after.state;
    expect(state.movingMs / 1000).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    expect(state.distanceM).toBe(0); // was 40, saved as ordinary timed distance
    expect(state.timedM).toBe(0);
    expect(state.heldMs / 1000).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    // No line before it to break: the 65 m fix never joined the track, so nothing is dashed either.
    expect(gapped(after.events)).toBe(false);
    // The run goes on at 3 m/s for 100 s: the average pace is the pace run (5:33/km).
    state = feed(state, run(40, 45, 145)).state;
    const r = readTracker(state);
    expect(r.movingSec).toBe(101); // RUN15 (the owner, Dec 20): gap time is not moving time
    expect(r.averagePace!).toBeCloseTo(1 / SPEED, 2);
  });

  it('(b) paused at 0:10 in that wait, resumed, the next fix at 0:40: the clock stays at 0:10', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 65)]);
    state = pauseTrack(state, T0 + 10_000).state;
    expect(state.movingMs / 1000).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    state = resumeRun(state);
    expect(clock(state, 39)).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    state = feed(state, [at(40, 0, 40, 5)]).state;
    expect(state.movingMs / 1000).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    expect(state.distanceM).toBe(0);
    expect(clock(state, 41)).toBe(1); // RUN15 (the owner, Dec 20): gap time is not moving time
    state = feed(state, run(40, 40, 140)).state;
    expect(readTracker(state).movingSec).toBe(101); // RUN15 (the owner, Dec 20): gap time is not moving time
    expect(state.distanceM).toBeCloseTo(300, -1);
  });

  it('(c) a point already on the track, then the same 45 s hole: 0:15, with a gap', () => {
    let { state } = feed(startTracker({ splitM: 1000 }), [at(0, 0, 0, 5)]);
    expect(clock(state, 45)).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    const after = feed(state, [at(40, 0, 45, 5)]);
    state = after.state;
    expect(state.movingMs / 1000).toBe(0); // RUN15 (the owner, Dec 20): gap time is not moving time
    expect(gapped(after.events)).toBe(true);
    expect(state.timedM).toBe(0);
  });

  it('a normal poor start, fixes 5 s apart, still credits the walk with its seconds (PLAN 4.4e)', () => {
    const poor = [0, 5, 10].map((s) => at(SPEED * s, 0, s, 40));
    const { state } = feed(startTracker({ splitM: 1000 }), [...poor, ...run(30, 10, 59)]);
    expect(state.movingMs / 1000).toBe(60);
    expect(readTracker(state).averagePace!).toBeCloseTo(1 / SPEED, 1);
  });
});
