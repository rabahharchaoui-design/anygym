import { describe, expect, it } from 'vitest';
import { lockAxis, readGesture, released, startsInEdge, type Gesture, pageFits } from '../gesture';
import { DECIDE_SHARE, FLICK, SLOP } from '../swipeTuning';
import { EDGE_DEAD_ZONE } from '../deckMode';

// PLAN Q4: what a finger on the deck means. Start point, travel and speed in; right, left, up or none out.

const size = { width: 340, height: 420 };
const g = (over: Partial<Gesture> & { dx?: number; dy?: number; vx?: number; vy?: number; x?: number }): Gesture => ({
  start: { x: over.x ?? 200, y: 400 },
  delta: { dx: over.dx ?? 0, dy: over.dy ?? 0 },
  velocity: { vx: over.vx ?? 0, vy: over.vy ?? 0 },
  size,
  deadZone: over.deadZone ?? EDGE_DEAD_ZONE,
  up: over.up ?? true,
});
const past = (n: number) => n * DECIDE_SHARE + 1;

describe('readGesture', () => {
  it('right keeps, left swaps, up removes, each past its threshold', () => {
    expect(readGesture(g({ dx: past(size.width) }))).toBe('right');
    expect(readGesture(g({ dx: -past(size.width) }))).toBe('left');
    expect(readGesture(g({ dy: -past(size.height) }))).toBe('up');
  });

  it('a drag released under the threshold is none (the card returns)', () => {
    expect(readGesture(g({ dx: size.width * DECIDE_SHARE - 1 }))).toBe('none');
    expect(readGesture(g({ dx: -40 }))).toBe('none');
    expect(readGesture(g({ dy: -(size.height * DECIDE_SHARE - 1) }))).toBe('none');
  });

  it('a quick flick decides with little travel, in its own direction only', () => {
    expect(readGesture(g({ dx: 40, vx: FLICK + 0.1 }))).toBe('right');
    expect(readGesture(g({ dx: -40, vx: -(FLICK + 0.1) }))).toBe('left');
    expect(readGesture(g({ dy: -40, vy: -(FLICK + 0.1) }))).toBe('up');
    // Thrown back the other way at the end: not a flick.
    expect(readGesture(g({ dx: 40, vx: -(FLICK + 0.1) }))).toBe('none');
    // Too short to be a stroke at all.
    expect(readGesture(g({ dx: 20, vx: 2 }))).toBe('none');
    expect(readGesture(g({ dy: -20, vy: -2 }))).toBe('none');
  });

  it('a press that starts in the left edge dead zone is never a swipe', () => {
    expect(readGesture(g({ x: 0, dx: 300 }))).toBe('none');
    expect(readGesture(g({ x: EDGE_DEAD_ZONE - 1, dx: 300, vx: 3 }))).toBe('none');
    expect(readGesture(g({ x: 10, dy: -300 }))).toBe('none');
    expect(readGesture(g({ x: EDGE_DEAD_ZONE, dx: 300 }))).toBe('right');
    // A deck without a dead zone (the intake, the owner review) takes it.
    expect(readGesture(g({ x: 2, dx: 300, deadZone: 0 }))).toBe('right');
  });

  it('down is never an action; a page scroll (up on a deck that takes no up) is never a remove', () => {
    expect(readGesture(g({ dy: 400, vy: 3 }))).toBe('none');
    expect(readGesture(g({ dy: -400, vy: -3, up: false }))).toBe('none');
  });

  it('a diagonal drag picks one direction: the larger move wins', () => {
    expect(readGesture(g({ dx: past(size.width), dy: -past(size.width) + 2 }))).toBe('right');
    expect(readGesture(g({ dx: -past(size.width), dy: -past(size.width) + 2 }))).toBe('left');
    expect(readGesture(g({ dx: past(size.height) - 2, dy: -past(size.height) }))).toBe('up');
    // Mostly up with a sideways lean far past the sideways threshold: still only up.
    expect(readGesture(g({ dx: 200, dy: -300 }))).toBe('up');
  });
});

describe('lockAxis', () => {
  it('waits for SLOP points before it is a drag', () => {
    expect(lockAxis(SLOP - 1, -(SLOP - 1), true)).toBeNull();
    expect(lockAxis(SLOP, 0, true)).toBe('x');
    expect(lockAxis(0, -SLOP, true)).toBe('up');
  });

  it('a tie is sideways, down is the page, up without an up gesture is the page', () => {
    expect(lockAxis(10, -10, true)).toBe('x');
    expect(lockAxis(2, 12, true)).toBe('page');
    expect(lockAxis(2, -12, false)).toBe('page');
  });
});

describe('released', () => {
  it('reads only the locked axis', () => {
    expect(released({ axis: 'x', dx: 10, dy: -400, vx: 0, vy: -3, ...size })).toBe('none');
    expect(released({ axis: 'up', dx: 400, dy: -10, vx: 3, vy: 0, ...size })).toBe('none');
    expect(released({ axis: 'page', dx: 400, dy: -400, vx: 3, vy: -3, ...size })).toBe('none');
    expect(released({ axis: null, dx: 400, dy: 0, vx: 3, vy: 0, ...size })).toBe('none');
  });

  it('a light deck (the owner review) decides on a light flick', () => {
    expect(released({ axis: 'x', dx: 12, dy: 0, vx: 0.4, vy: 0, ...size, light: true })).toBe('right');
    expect(released({ axis: 'x', dx: 12, dy: 0, vx: 0.4, vy: 0, ...size })).toBe('none');
  });
});

describe('startsInEdge', () => {
  it('is the dead zone, from the screen edge', () => {
    expect(startsInEdge(0, EDGE_DEAD_ZONE)).toBe(true);
    expect(startsInEdge(EDGE_DEAD_ZONE, EDGE_DEAD_ZONE)).toBe(false);
    expect(startsInEdge(0, 0)).toBe(false);
  });
});

describe('pageFits (Dec 12: a page that scrolls must scroll; up removes only on a page that shows whole)', () => {
  it('a page no taller than its box fits (a 1 px rounding allowed)', () => {
    expect(pageFits(800, 800)).toBe(true);
    expect(pageFits(801, 800)).toBe(true);
  });
  it('a page taller than its box (the review list under a target deck counted) does not: up is the page', () => {
    expect(pageFits(1400, 800)).toBe(false);
    expect(pageFits(802, 800)).toBe(false);
  });
});
