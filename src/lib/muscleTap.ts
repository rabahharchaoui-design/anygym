// Leftover of M19d (open-bugs Dec 11): on the exercise card's small body pair some muscle pieces are
// 2 to 4 px wide (the hamstrings), so a finger cannot be sure to land on them. A tap picks the nearest
// muscle within a finger's width of the touch instead. Pure: boxes in screen points in, one region or
// none out. The screen reads the boxes from the drawing (components/muscles/tapRegion.ts).

/** About half a fingertip: a tap counts for a muscle up to this far from its drawn piece (points). */
export const FINGER_RADIUS = 22;

export type Box = { left: number; top: number; right: number; bottom: number };
/** One drawn piece of a muscle region (a region has several: left and right, front and back). */
export type Piece<R extends string = string> = { region: R; box: Box };
export type Point = { x: number; y: number };

/** Distance from a point to a box: 0 inside it. */
export function distanceToBox(p: Point, b: Box): number {
  const dx = Math.max(b.left - p.x, 0, p.x - b.right);
  const dy = Math.max(b.top - p.y, 0, p.y - b.bottom);
  return Math.hypot(dx, dy);
}

const centreDistance = (p: Point, b: Box) => Math.hypot((b.left + b.right) / 2 - p.x, (b.top + b.bottom) / 2 - p.y);

/**
 * The region whose nearest piece is closest to the tap, if within `radius`; on a tie (two pieces as
 * close, for example the tap inside both boxes) the piece whose centre is nearest wins. Null when no
 * piece is within reach: the tap was not on a muscle.
 */
export function nearestRegion<R extends string>(tap: Point, pieces: readonly Piece<R>[], radius = FINGER_RADIUS): R | null {
  let best: { region: R; d: number; c: number } | null = null;
  for (const piece of pieces) {
    const d = distanceToBox(tap, piece.box);
    if (d > radius) continue;
    const c = centreDistance(tap, piece.box);
    if (!best || d < best.d || (d === best.d && c < best.c)) best = { region: piece.region, d, c };
  }
  return best?.region ?? null;
}
