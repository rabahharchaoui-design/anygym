// The second tap of a double tap (SPEC 13.3): for a short window, a tap landing at the spot of the one
// that just closed something (a sheet, a dialog, an Apply) is swallowed before anything under it sees
// it. Moved out of TimeBudgetSheet (PLAN 3.6) so every sheet uses the one copy (PLAN M17c).

/** As far as a second tap of a double tap lands from the first. */
export const SWALLOW_PX = 44;

/** `keep`: a tap it says yes to goes through all the same (a sheet still open under the closed one). */
export function swallowRepeat(x: number, y: number, ms: number, px = SWALLOW_PX, keep?: (e: Event) => boolean): void {
  if (ms <= 0) return;
  const near = (e: Event) => {
    const p = e as MouseEvent & Partial<TouchEvent>;
    const t = p.changedTouches?.[0];
    const ex = t ? t.clientX : p.clientX;
    const ey = t ? t.clientY : p.clientY;
    return typeof ex === 'number' && typeof ey === 'number' && Math.hypot(ex - x, ey - y) <= px;
  };
  const stop = (e: Event) => {
    if (!near(e) || keep?.(e)) return;
    e.preventDefault();
    e.stopPropagation();
  };
  // The whole tap, from down to click: a long press timer started on the down never runs on (M17c).
  const types = ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click'] as const;
  // Not passive: a window touch listener is passive by default, and could not stop the tap.
  for (const t of types) window.addEventListener(t, stop, { capture: true, passive: false });
  window.setTimeout(() => {
    for (const t of types) window.removeEventListener(t, stop, true);
  }, ms);
}
