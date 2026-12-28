// The second tap of a double tap (SPEC 13.3, PLAN M17c, M17e, M17f). A tap that closes a sheet or
// dialog (or applies one) leaves a guard at its spot, for GUARD_MS from that tap's own down (event time:
// a close handled late on a busy phone never stretches the window over a later deliberate tap):
//  1. The second half of a double tap (a tap on the same spot, SAME_SPOT_PX, in the window) dies,
//     whatever lies under it: nobody double taps on purpose.
//  2. A tap a little further off in the window (up to GUARD_PX, a double tap's drift) dies only on a
//     control that commits or destroys data (data-commit); every other control gets it, so a quick
//     deliberate tap on the next control (Continue under a sheet's Done) is delivered.
//  3. Everything later or elsewhere lives. Decided from the events' own timestamps, never a timer.

/** A tap within this long of the closing one is the same double tap (the app's TAP_GUARD_MS). */
export const GUARD_MS = 350;
/** The same spot: where the second tap of a double tap lands on the first (a finger's own wobble). */
export const SAME_SPOT_PX = 24;
/** As far as a second tap of a double tap drifts from the first. */
export const GUARD_PX = 44;

/** A finger that goes further than this from where it came down slides: no longer a tap, nor a hold. */
export const TAP_SLOP_PX = 10;
export const slidFrom = (from: { x: number; y: number }, x: number, y: number): boolean => Math.hypot(x - from.x, y - from.y) > TAP_SLOP_PX;

/** The spot, from the closing tap's down (`from`) until the window ends (`until`). */
export type Guard = { x: number; y: number; from: number; until: number };

/** The guard a tap that came down at (x, y) at event time `t` leaves: `ms` from that down, never from the close. */
export const guardAt = (x: number, y: number, t: number, ms = GUARD_MS): Guard => ({ x, y, from: t, until: t + ms });
export type Tap = { x: number; y: number; t: number; commit: boolean };

/** True when the tap must be swallowed (rules 1 and 2 above). */
export function shouldSwallow(guard: Guard | null, tap: Tap): boolean {
  if (!guard) return false;
  // From the closing tap's own down, so a tap queued while the close was still being handled counts.
  if (tap.t < guard.from || tap.t >= guard.until) return false;
  const d = Math.hypot(tap.x - guard.x, tap.y - guard.y);
  return d <= SAME_SPOT_PX || (tap.commit && d <= GUARD_PX);
}
