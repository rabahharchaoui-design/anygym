// A run with location off (first-time user review, Dec 26). There is no position to wait for, so the
// clock runs by itself: time only, no distance, pace or route. Pure. `timedAt` on the tracker is the
// moment up to which that time is already in `movingMs`; absent, the run is measured by positions and
// nothing here touches it (RUN15: waiting for the first fix with location ON still counts nothing).
import { addPoint, type TrackerState } from './tracker';
import type { RawPoint } from './types';

/**
 * Location is off: the clock runs from `now`. A run that already has a track keeps its gap rule. Rough
 * fixes from before it (still settling) are dropped: the clock did not count while they came. Only the
 * first refusal does this; refused again while already time only changes nothing here.
 */
export const startTimed = (state: TrackerState, now: number): TrackerState => (state.timedAt !== undefined || state.lastRecorded ? state : { ...state, timedAt: now, settle: null });

/** The time since `timedAt` joins the moving time (a beat of the clock, a pause, the end). */
export function bankTimed(state: TrackerState, now: number): TrackerState {
  if (state.timedAt === undefined || state.manual || now <= state.timedAt) return state;
  return { ...state, movingMs: state.movingMs + (now - state.timedAt), timedAt: now };
}

/**
 * The track starts at `trackT` (location was turned on): from there the run is measured like any
 * other. The time before it stays in the clock as held time, out of every pace and every split: it was
 * before the track, so no kilometre holds it and it is no GPS gap. A beat may have counted past
 * `trackT` already (the fixes that settled the start): the track counts those seconds itself.
 */
function endTimed(state: TrackerState, trackT: number): TrackerState {
  const { timedAt, ...rest } = state;
  const heldMs = Math.max(0, state.movingMs + (trackT - timedAt!));
  return { ...rest, movingMs: heldMs, heldMs };
}

/**
 * addPoint for the live run. With location off a position ends the time-only clock only once it is
 * recorded; one that is dropped or still settling leaves the clock running and the run time only.
 */
export function addPointTimed(state: TrackerState, raw: RawPoint): ReturnType<typeof addPoint> {
  const out = addPoint(state, raw);
  if (state.timedAt === undefined || out.event.type !== 'recorded') return out;
  return addPoint(endTimed(state, (out.event.withheld ?? out.event.point).t), raw);
}
