// The second tap of a double tap (SPEC 13.3): a tap that just closed something (a sheet, a dialog, an
// Apply) leaves a guard at its spot: the second half of a double tap there dies whatever is under it,
// a tap a little off dies only on a control that commits or destroys data ([data-commit]). The
// decision is lib/tapGuard's, from the events' timestamps: no timer adds or removes anything (M17f).
import { GUARD_MS, guardAt, shouldSwallow, waitLeft, type Guard } from '../lib/tapGuard';

let guard: Guard | null = null;
/** A tap on these goes through all the same (a sheet still open under the one that closed). */
let keep: ((target: Node) => boolean) | null = null;
/** The closed sheet picked what Start starts (a gym, a day): a control marked [data-waits] waits instead of losing the tap. */
let waits = false;

/**
 * Guards the spot (x, y) of the tap that came down at `t` (an event timeStamp) for `ms` from that down
 * (lib/tapGuard guardAt): a close handled late does not stretch it.
 */
export function guardTap(x: number, y: number, t: number, ms = GUARD_MS, keepIf?: (target: Node) => boolean, startWaits = false): void {
  guard = guardAt(x, y, t, ms);
  keep = keepIf ?? null;
  waits = startWaits;
}

/** How long a [data-waits] control holds this click before it acts (hooks/useWaitOutGuard); 0: at once. */
export const guardLeft = (e: { clientX: number; clientY: number; timeStamp: number }): number =>
  waits ? waitLeft(guard, { x: e.clientX, y: e.clientY, t: e.timeStamp, commit: true }, performance.now()) : 0;

/**
 * The control the finger went down on. A hold that ends a screen (Hold to end) leaves the finger down on
 * what replaces it, and Chromium sends that lift's click to the new control: it was never pressed.
 */
let pressed: Element | null = null;

/** True for the click of a press whose control has gone (a click with detail 0 has no finger: VoiceOver, a script). */
function orphan(e: Event): boolean {
  if (e.type === 'pointerdown') pressed = e.target instanceof Element ? e.target.closest('button, a, [role]') : null;
  if (e.type !== 'click' || !(e as MouseEvent).detail || !pressed || pressed.isConnected) return false;
  pressed = null;
  return true;
}

function stop(e: Event): void {
  if (orphan(e)) {
    e.preventDefault();
    return e.stopPropagation();
  }
  if (!guard) return;
  const p = e as MouseEvent & Partial<TouchEvent>;
  const touch = p.changedTouches?.[0];
  const x = touch ? touch.clientX : p.clientX;
  const y = touch ? touch.clientY : p.clientY;
  const target = e.target instanceof Element ? e.target : null;
  if (typeof x !== 'number' || typeof y !== 'number' || !target) return;
  if (keep?.(target)) return;
  if (waits && target.closest('[data-waits]')) return;
  const commit = !!target.closest('[data-commit]');
  if (!shouldSwallow(guard, { x, y, t: e.timeStamp, commit })) return;
  // A finger already scrolling the page: its touchend cannot be cancelled, and brings no click to stop.
  if (e.cancelable) e.preventDefault();
  e.stopPropagation();
}

if (typeof window !== 'undefined') {
  // The whole tap, from down to click: a long press started on the down never runs on. Not passive:
  // a window touch listener is passive by default and could not stop the tap.
  for (const t of ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click'] as const) window.addEventListener(t, stop, { capture: true, passive: false });
}
