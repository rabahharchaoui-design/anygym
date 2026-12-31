// The end of an auto pause: how long the way off the standing spot took. Pure. The clock stood, and
// the runner is seen to move only some meters later (tracker.ts), so those meters need their seconds:
// without them the average pace and the split they fall in came out too fast.
// GPS drifts while the runner stands, so no fix says "still on the spot" for sure. What is known is
// the way and how fast this runner goes: the seconds are never more than the way takes at the run's
// own average speed, so standing is not counted as running.
import { haversineM } from './geo';
import { averagePace } from './pace';
import { RESUME_LOOKBACK_SEC, SPEED_MOVING_MPS, type GpsPoint } from './types';
import type { TrackerState } from './tracker';

/**
 * The trail began on a stand when the way since then fills at most this share of its time (at least
 * 2.4 of 8 s stood). Higher, a slow walk at poor accuracy that only looked like a stand lost seconds
 * and read too fast (over the 35 % of the 4.6a test); lower, more of the drift is timed as running.
 */
const STOOD_SHARE = 0.7;

/** The runner's speed, m/s: the run's average so far; before it has one, the speed they move off with. */
function runnerSpeed(state: TrackerState, trail: readonly GpsPoint[], p: GpsPoint): number {
  const pace = averagePace((state.movingMs - state.heldMs) / 1000, state.timedM);
  if (pace !== null) return Math.max(SPEED_MOVING_MPS, 1 / pace);
  const q = trail.findLast((x) => p.t - x.t >= RESUME_LOOKBACK_SEC * 1000) ?? trail[0];
  return Math.max(SPEED_MOVING_MPS, p.speed ?? (q && q.t < p.t ? haversineM(q, p) / ((p.t - q.t) / 1000) : 0));
}

/**
 * Milliseconds the `restM` meters from the standing spot to `p` (the fix that ends the auto pause)
 * took. With the phone's own speed the last fix still said standing, so it is the time since then.
 * Without it, the way since the trail began (at least 8 s back), where a runner still stood: that
 * leaves out what the spot drifted before. When that way fills the trail (a slow walk, STOOD_SHARE),
 * they were off before it began and the whole leg counts. Never more than since the clock stood.
 */
export function leavingMs(state: TrackerState, p: GpsPoint, restM: number): number {
  const trail = state.trail ?? [];
  const [first, last] = [trail[0], trail[trail.length - 1]];
  const mps = runnerSpeed(state, trail, p);
  const wholeMs = (restM / mps) * 1000;
  const lately = first ? (haversineM(first, p) / mps) * 1000 : Infinity;
  const seen = p.speed !== undefined && last?.speed !== undefined ? p.t - last.t : first && lately <= STOOD_SHARE * (p.t - first.t) ? lately : Infinity;
  const stoodMs = p.t - (state.clockTo ?? state.lastRecorded?.t ?? p.t);
  return Math.max(0, Math.min(seen, wholeMs, stoodMs));
}

/** The auto pause switch. Switched on while standing, the clock had counted up to the last good point. */
export const setAutoPause = (state: TrackerState, on: boolean): TrackerState => ({ ...state, autoPause: on, ...(on && state.stopped && state.lastGood ? { clockTo: state.lastGood.t } : {}) });
