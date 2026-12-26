// The clock on the live screen (PLAN 4.4a). The engine's moving time only moves when a position
// arrives (every few seconds on an iPhone), so the face adds the time since the last one. Pure:
// the clock comes in as `now`. The rule itself (what the next position would add) is gps pendingMs.
//
// What the face shows, in one place:
// - Running: the counted time plus the time since the last good position, so it reads 1, 2, 3.
//   When the next position lands the engine counts exactly that stretch, so the face never steps back.
// - Paused by hand or auto paused: the counted time, standing still. A pause by hand counts the
//   time since the last position first (gps pauseRun), so the face does not drop at the tap.
// - Right after Resume, and before the first recorded position: it stands (no time is counted).
// - No position for longer than GAP_SEC (15 s): that wait has become a GPS gap, and none of it is
//   moving time (RUN15, the owner, Dec 20; SPEC 12.2). The wait is only known to be a gap once
//   GAP_SEC pass, so the face counts them as it always did (a position that comes sooner counts them
//   in full), and at that moment it goes back to the time of the last position while the screen
//   says "GPS lost · time on hold" (liveNote): the one step back, never without those words. It
//   stands there until positions return, then goes on.
// - Saved time is always the engine's, and never less than the face showed: a position that arrives
//   late and starts an auto pause still counts the time the face had shown (live fix `now`, PLAN 4.4c).
import { GAP_SEC, clockStopped, pendingMs, type TrackerReading, type TrackerState } from '../gps';
import { readLive, type LiveRun } from './live';

/** Moving time as the face shows it, in ms: counted time plus what the next position would add. */
export const liveMovingMs = (tracker: TrackerState, nowMs: number): number => tracker.movingMs + pendingMs(tracker, nowMs);

/** The same in seconds (not rounded). */
export const liveMovingSec = (tracker: TrackerState, nowMs: number): number => liveMovingMs(tracker, nowMs) / 1000;

/** The live reading with the moving time of the face. Distance and pace still move per position. */
export function readLiveAt(run: LiveRun, nowMs: number): TrackerReading {
  const reading = gapPace(readLive(run), run.tracker, nowMs);
  const movingSec = liveMovingSec(run.tracker, nowMs);
  return movingSec === reading.movingSec ? reading : { ...reading, movingSec };
}

/**
 * PLAN 4.4b (6): in a GPS gap the current pace is no reading of now any more: none is shown ("--")
 * until positions come back. The average pace is the run's own and stays.
 */
export function gapPace(reading: TrackerReading, tracker: TrackerState, nowMs: number): TrackerReading {
  return reading.currentPace !== null && inGap(tracker, nowMs) ? { ...reading, currentPace: null } : reading;
}

/**
 * PLAN 4.4b (6): time to start the position watch again. Phones do not always pick up by themselves
 * after losing the signal: once no position came for GAP_SEC (a gap, or none yet, or the phone said
 * unavailable), and the watch has run that long, it is started fresh; again every GAP_SEC while it
 * lasts. Never while paused by hand, and never when location is off (asking again changes nothing).
 */
export function rewatchDue(run: LiveRun, nowMs: number, watchStartedMs: number): boolean {
  const t = run.tracker;
  if (t.manual || run.gps === 'denied' || nowMs - watchStartedMs < GAP_SEC * 1000) return false;
  const since = nowMs - (t.lastGood?.t ?? watchStartedMs);
  return since > GAP_SEC * 1000 || run.gps === 'unavailable';
}

/** The clock would be counting (running, not paused, not auto paused, the track started). */
const counting = (t: TrackerState): boolean => !!t.lastGood && !!t.lastRecorded && !t.manual && !t.afterPause && !clockStopped(t);

/** No position for longer than GAP_SEC while the clock was counting: a gap. The face holds and says GPS is lost. */
export function inGap(tracker: TrackerState, nowMs: number): boolean {
  return counting(tracker) && nowMs - tracker.lastGood!.t > GAP_SEC * 1000;
}

/**
 * How long until the face changes by itself: the next whole second of the shown time, or the
 * moment the wait turns into a gap (one more wake, so the screen can say so and the face goes back to
 * the counted time), whichever comes first. Null while it stands still (paused, auto paused, waiting
 * for GPS, in a gap): then only the engine can change it, and no timer runs, except one wake when the
 * dot's position turns stale.
 * `hereMs` is the time of the position the map dot shows (LiveRun here). Paused by hand the tracker
 * keeps no positions, so this is how the screen knows when the dot goes stale (PLAN R5 1): one wake
 * at that moment, so the dot goes (liveHere), and none after it until a new position comes in.
 */
export function msToNextFace(tracker: TrackerState, nowMs: number, hereMs: number | null = null): number | null {
  // Location off: the clock counts by itself, second by second (gps timed.ts).
  if (tracker.timedAt !== undefined && !tracker.manual) return 1000 - (liveMovingMs(tracker, nowMs) % 1000);
  if (!counting(tracker)) {
    if (tracker.manual) return hereMs === null ? null : toStale(hereMs, nowMs);
    // Auto paused: one wake when the last position turns older than GAP_SEC, so the screen can say
    // GPS is lost (PLAN 4.4f 2, liveNote).
    if (tracker.lastGood && clockStopped(tracker)) return toStale(tracker.lastGood.t, nowMs);
    // Minors 3: waiting for the track (a rough first fix settling, or after Resume): one wake when the
    // dot's position turns stale, so the dot goes (liveHere). The clock stands either way.
    return hereMs === null ? null : toStale(hereMs, nowMs);
  }
  const since = nowMs - tracker.lastGood!.t;
  // A position stamped a little ahead of the clock starts counting when the clock gets there.
  if (since < 0) return -since + 1;
  if (since > GAP_SEC * 1000) return null;
  const toGap = GAP_SEC * 1000 - since + 1;
  const toSecond = 1000 - ((tracker.movingMs + since) % 1000);
  return Math.max(1, Math.min(toSecond, toGap));
}

/** The wait until a position stamped `t` is older than GAP_SEC (stale: no dot, GPS lost), or null once it is. */
function toStale(t: number, nowMs: number): number | null {
  const ms = GAP_SEC * 1000 - (nowMs - t) + 1;
  return ms > 0 ? ms : null;
}

/** A step back of at most this many seconds is not shown (see faceSec). */
export const FACE_HOLD_SEC = 1;

/**
 * The whole second the face prints, given the one it printed last (null: none yet). It only steps
 * back when it must: a drop of one second is held, so a number never repeats backwards; a larger
 * drop is shown, because the face never stays more than a second ahead of the truth. With every
 * position given its arrival time (live fix `now`) the time itself never drops: this is a guard.
 */
export function faceSec(prev: number | null, movingMs: number): number {
  const whole = Math.floor(Math.max(0, movingMs) / 1000);
  return prev !== null && whole < prev && prev - whole <= FACE_HOLD_SEC ? prev : whole;
}
