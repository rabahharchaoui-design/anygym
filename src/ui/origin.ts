// PLAN POL2 (the owner's request of Dec 18, pass 2): origin-aware menus and sheets. Pure geometry: the
// point of a box a popover or sheet grows from, toward the control that opened it.

export type Box = { left: number; top: number; width: number; height: number };
export type Point = { x: number; y: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The trigger's centre, in the box's own coordinates, kept inside the box (its nearest edge). */
export function originIn(trigger: Box, box: Box): Point {
  const cx = trigger.left + trigger.width / 2;
  const cy = trigger.top + trigger.height / 2;
  return { x: clamp(cx - box.left, 0, box.width), y: clamp(cy - box.top, 0, box.height) };
}

/** As a CSS transform-origin (px, rounded to a tenth). */
export const originCss = (p: Point): string => `${Math.round(p.x * 10) / 10}px ${Math.round(p.y * 10) / 10}px`;
