// The second tap of a double tap (SPEC 13.3, PLAN M17c, M17e). A tap that closes a sheet or dialog
// leaves a guard at its spot; a later tap is the same double tap when it lands within the radius and
// the window, and it is swallowed only when it would reach a control that commits or destroys data
// (data-commit: Log set and the set squares, Finish, Discard, Delete, Start, End run). Decided from the
// events' own timestamps, never by a timer that may run late when the main thread stalls.

/** A tap within this long of the closing one is the same double tap (the app's TAP_GUARD_MS). */
export const GUARD_MS = 350;
/** As far as a second tap of a double tap lands from the first. */
export const GUARD_PX = 44;

/** The spot, from the closing tap's down (`from`) until the window ends (`until`, the close + GUARD_MS). */
export type Guard = { x: number; y: number; from: number; until: number };
export type Tap = { x: number; y: number; t: number; commit: boolean };

/** True when the tap must be swallowed: a commit control hit within the guard's window and radius. */
export function shouldSwallow(guard: Guard | null, tap: Tap, px = GUARD_PX): boolean {
  if (!guard || !tap.commit) return false;
  // From the closing tap's own down, so a tap queued while the close was still being handled counts.
  return tap.t >= guard.from && tap.t < guard.until && Math.hypot(tap.x - guard.x, tap.y - guard.y) <= px;
}
