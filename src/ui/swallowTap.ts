// The second tap of a double tap (SPEC 13.3): a tap that just closed something (a sheet, a dialog, an
// Apply) leaves a guard at its spot: the second half of a double tap there dies whatever is under it,
// a tap a little off dies only on a control that commits or destroys data ([data-commit]). The
// decision is lib/tapGuard's, from the events' timestamps: no timer adds or removes anything (M17f).
import { GUARD_MS, shouldSwallow, type Guard } from '../lib/tapGuard';

let guard: Guard | null = null;
/** A tap on these goes through all the same (a sheet still open under the one that closed). */
let keep: ((target: Node) => boolean) | null = null;

/**
 * Guards the spot (x, y) of the tap that came down at `t` (an event timeStamp): from then until `ms`
 * after now (the close), on the same clock as the events' timestamps (performance.now).
 */
export function guardTap(x: number, y: number, t: number, ms = GUARD_MS, keepIf?: (target: Node) => boolean): void {
  guard = { x, y, from: t, until: Math.max(t, performance.now()) + ms };
  keep = keepIf ?? null;
}

function stop(e: Event): void {
  if (!guard) return;
  const p = e as MouseEvent & Partial<TouchEvent>;
  const touch = p.changedTouches?.[0];
  const x = touch ? touch.clientX : p.clientX;
  const y = touch ? touch.clientY : p.clientY;
  const target = e.target instanceof Element ? e.target : null;
  if (typeof x !== 'number' || typeof y !== 'number' || !target) return;
  if (keep?.(target)) return;
  const commit = !!target.closest('[data-commit]');
  if (!shouldSwallow(guard, { x, y, t: e.timeStamp, commit })) return;
  e.preventDefault();
  e.stopPropagation();
}

if (typeof window !== 'undefined') {
  // The whole tap, from down to click: a long press started on the down never runs on. Not passive:
  // a window touch listener is passive by default and could not stop the tap.
  for (const t of ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click'] as const) window.addEventListener(t, stop, { capture: true, passive: false });
}
