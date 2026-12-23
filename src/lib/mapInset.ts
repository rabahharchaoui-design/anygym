// The room the run screens' bars take over a map, in whole CSS pixels (PLAN fix-run-map-inset).
// MapLibre throws on a padding that is not a number or is below zero ("Invalid value for
// edge-insets"), so every inset a map gets passes through here: never NaN, never negative, never a
// string, 0 until it is measured.

export type MapInset = { top: number; bottom: number };
export type MapPadding = { top: number; bottom: number; left: number; right: number };

const PX = /^\s*(-?\d+(?:\.\d+)?)(?:px)?\s*$/;

/** Any value as a safe inset: a finite whole number of pixels, 0 or more. "12px" is 12; anything else unknown is 0. */
export function insetPx(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(PX.exec(value)?.[1] ?? NaN) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** An inset from two lengths, each made safe; `under` is room more at the foot (a row over the map's bottom). */
export const mapInset = (top: unknown, bottom: unknown, under: unknown = 0): MapInset => ({ top: insetPx(top), bottom: insetPx(bottom) + insetPx(under) });

/**
 * The inset from what is measured on screen: the bottom edge of what covers the map's top, and the top
 * edge of what covers its foot, in the viewport of `viewHeight`. Something scrolled above the screen or
 * below it covers nothing (0), never a negative room.
 */
export function coverInset(topCoverBottom: unknown, footCoverTop: unknown, viewHeight: unknown): MapInset {
  const view = insetPx(viewHeight);
  const foot = typeof footCoverTop === 'number' && Number.isFinite(footCoverTop) ? footCoverTop : view;
  return { top: insetPx(topCoverBottom), bottom: insetPx(view - foot) };
}

/** The padding handed to the map: the inset (made safe) plus `extra` on every side. */
export function mapPadding(inset: Partial<MapInset> | null | undefined, extra = 0): MapPadding {
  const pad = insetPx(extra);
  return { top: insetPx(inset?.top) + pad, bottom: insetPx(inset?.bottom) + pad, left: pad, right: pad };
}

/** Two insets are the same room (so a screen keeps its state object and nothing re-renders). */
export const sameInset = (a: MapInset, b: MapInset) => a.top === b.top && a.bottom === b.bottom;
