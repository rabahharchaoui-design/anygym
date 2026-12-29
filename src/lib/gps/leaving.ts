// The end of an auto pause: how long the way off the standing spot took. Pure. The clock stood, and
// the runner is seen to move only some meters later (tracker.ts), so those meters need their seconds:
// without them the average pace and the split they fall in came out too fast.
import { haversineM } from './geo';
import { AUTO_PAUSE_SEC, STILL_RADIUS_M, STILL_SPEED_MPS, type GpsPoint } from './types';
import type { TrackerState } from './tracker';

/** The newest fix of the trail within the standing circle of `spot`. */
const lastNear = (trail: readonly GpsPoint[], spot: GpsPoint): GpsPoint | undefined => trail.findLast((q) => haversineM(q, spot) <= STILL_RADIUS_M);

/**
 * The last fix still on the spot. A long stand drifts, so where the runner stood when the trail
 * begins (its oldest fix, at least 8 s back) is asked first; it counts only when at most the standing
 * circle's meters were covered before it, else the runner was off already. Then the spot itself.
 */
function lastOnSpot(trail: readonly GpsPoint[], spot: GpsPoint, p: GpsPoint): GpsPoint | undefined {
  const drifted = trail[0] && lastNear(trail, trail[0]);
  return drifted && haversineM(spot, p) - haversineM(drifted, p) <= STILL_RADIUS_M ? drifted : lastNear(trail, spot);
}

/**
 * Milliseconds the `restM` meters from the standing spot to `p` (the fix that ends the auto pause)
 * took: since the last fix still on the spot, never the standing before it. Null when that moment
 * cannot be told: no such fix, or then no fix for longer than AUTO_PAUSE_SEC (a stand of its own).
 * With fixes seconds apart the wait after that last fix may still hold some standing: slower than
 * STILL_SPEED_MPS is standing (SPEC 12.3), so the meters never take longer than that.
 */
export function leavingMs(state: TrackerState, p: GpsPoint, restM: number): number | null {
  const spot = state.stopAt ?? state.lastRecorded;
  const trail = state.trail ?? [];
  const left = spot && lastOnSpot(trail, spot, p);
  if (!left) return null;
  // A surprising fix that waited for this one (estimate.ts) was off the spot too: it is no hole.
  const pending = state.est?.pending;
  const next = trail[trail.indexOf(left) + 1] ?? (pending && pending.t > left.t ? pending : p);
  if (next.t - left.t > AUTO_PAUSE_SEC * 1000) return null;
  const from = Math.max(left.t, state.clockTo ?? left.t);
  return Math.min(Math.max(0, p.t - from), (restM / STILL_SPEED_MPS) * 1000);
}

/** The auto pause switch. Switched on while standing, the clock had counted up to the last good point. */
export const setAutoPause = (state: TrackerState, on: boolean): TrackerState => ({ ...state, autoPause: on, ...(on && state.stopped && state.lastGood ? { clockTo: state.lastGood.t } : {}) });
