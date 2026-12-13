// PLAN Q4: what a finger on the deck's top card means, as pure functions (no DOM): where it started,
// how far and how fast it moved, in; the deck's action, out. The deck (SwipeDeck) only reads these.
// Right keeps, left swaps, up removes (only on a deck that takes an up, and only while its page does
// not scroll: there a vertical drag is the page's). A press that starts in the edge dead zone is never
// a swipe. The axis is locked once the finger has moved SLOP points, so a diagonal drag picks one
// direction and keeps it; down is always the page's.
import { DECIDE_SHARE, FLICK, LIGHT_FLICK, LIGHT_TRAVEL, SLOP } from './swipeTuning';

/** The locked direction of a drag: sideways (keep or swap), up (remove), or the page's (scroll). */
export type Axis = 'x' | 'up' | 'page';

export type Action = 'right' | 'left' | 'up' | 'none';

/**
 * Dec 12 (orchestrator, Grok's feel audit): a page that scrolls must scroll. The deck takes an up swipe
 * only when its whole page shows without scrolling, everything under the deck counted (Quick's review
 * list included): there the card keeps pan-y, a vertical drag scrolls, and Remove is the button.
 */
export const pageFits = (scrollHeight: number, clientHeight: number) => scrollHeight <= clientHeight + 1;

/** A press starting left of `deadZone` (px from the screen's left edge) is not a swipe. */
export const startsInEdge = (x: number, deadZone: number) => x < deadZone;

/** The drag's axis once it has moved SLOP points (null: still a press); the larger move wins. */
export function lockAxis(dx: number, dy: number, up: boolean): Axis | null {
  if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return 'x';
  return up && dy < 0 ? 'up' : 'page';
}

/** The minimum travel of a flick (a quick stroke that decides by its speed). */
const FLICK_TRAVEL = 24;

export type Release = {
  axis: Axis | null;
  /** Travel along the axis since the press (px; right and down are positive). */
  dx: number;
  dy: number;
  /** The finger's speed along the axis at release (px per ms). */
  vx: number;
  vy: number;
  /** The card's size: a release past DECIDE_SHARE of it decides. */
  width: number;
  height: number;
  /** A light deck (the owner review): a light flick decides. */
  light?: boolean;
};

/** What a released drag does: a decision past the threshold or on a flick, else 'none' (the card returns). */
export function released({ axis, dx, dy, vx, vy, width, height, light }: Release): Action {
  if (axis === 'x') {
    const flick = Math.abs(vx) > (light ? LIGHT_FLICK : FLICK) && Math.sign(vx) === Math.sign(dx) && Math.abs(dx) > (light ? LIGHT_TRAVEL : FLICK_TRAVEL);
    if (Math.abs(dx) <= width * DECIDE_SHARE && !flick) return 'none';
    return dx > 0 ? 'right' : 'left';
  }
  if (axis === 'up') {
    const flick = vy < -FLICK && dy < -FLICK_TRAVEL;
    return dy < -height * DECIDE_SHARE || flick ? 'up' : 'none';
  }
  return 'none';
}

export type Gesture = { start: { x: number; y: number }; delta: { dx: number; dy: number }; velocity: { vx: number; vy: number }; size: { width: number; height: number }; deadZone: number; up: boolean; light?: boolean };

/** A whole gesture at once (start, travel, speed): the action it ends in. */
export function readGesture({ start, delta, velocity, size, deadZone, up, light }: Gesture): Action {
  if (startsInEdge(start.x, deadZone)) return 'none';
  const axis = lockAxis(delta.dx, delta.dy, up);
  return released({ axis, ...delta, ...velocity, ...size, ...(light ? { light } : {}) });
}
