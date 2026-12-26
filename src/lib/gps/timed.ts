// A run with location off (first-time user review, Dec 26). There is no position to wait for, so the
// clock runs by itself: time only, no distance, pace or route. Pure. `timedAt` on the tracker is the
// moment up to which that time is already in `movingMs`; absent, the run is measured by positions and
// nothing here touches it (RUN15: waiting for the first fix with location ON still counts nothing).
import { judgePoint } from './filter';
import { addSplitStep } from './splits';
import type { TrackerState } from './tracker';
import type { RawPoint } from './types';

/** Location is off: the clock runs from `now`. A run that already has a track keeps its gap rule. */
export const startTimed = (state: TrackerState, now: number): TrackerState => (state.timedAt !== undefined || state.lastRecorded ? state : { ...state, timedAt: now });

/** The time since `timedAt` joins the moving time (a beat of the clock, a pause, the end). */
export function bankTimed(state: TrackerState, now: number): TrackerState {
  if (state.timedAt === undefined || state.manual || now <= state.timedAt) return state;
  return { ...state, movingMs: state.movingMs + (now - state.timedAt), timedAt: now };
}

/**
 * A trusted position came after all (location was turned on): from it on the run is measured like any
 * other. The time before it stays in the clock as held time (out of every pace), and the split it
 * falls in is flagged, exactly like time with no distance of its own in an older run.
 */
export function endTimed(state: TrackerState, raw: RawPoint): TrackerState {
  if (state.timedAt === undefined || state.manual || !judgePoint(state.lastGood, raw, state.afterPause).ok) return state;
  const { timedAt: _off, ...rest } = bankTimed(state, raw.t!);
  return { ...rest, heldMs: rest.movingMs, splits: addSplitStep(rest.splits, { distanceM: 0, ms: rest.movingMs, timed: false, gap: true }).state };
}
