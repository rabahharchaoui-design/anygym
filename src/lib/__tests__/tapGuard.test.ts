import { describe, expect, it } from 'vitest';
import { GUARD_MS, guardAt, SAME_SPOT_PX, shouldSwallow, waitLeft, type Guard, slidFrom, TAP_SLOP_PX } from '../tapGuard';

const guard: Guard = { x: 100, y: 600, from: 1000, until: 1000 + GUARD_MS };

describe('shouldSwallow (PLAN M17e, M17f)', () => {
  it('a commit control inside the window and the radius: swallowed', () => {
    expect(shouldSwallow(guard, { x: 110, y: 610, t: 1060, commit: true })).toBe(true);
  });
  it('the same spot in the window: swallowed whatever is under it (Apply twice never opens the row below)', () => {
    expect(shouldSwallow(guard, { x: 108, y: 612, t: 1120, commit: false })).toBe(true);
  });
  it('a nearby control that commits nothing, quick and deliberate (Continue 40 px from Done, 200 ms on): delivered', () => {
    expect(shouldSwallow(guard, { x: 100, y: 560, t: 1200, commit: false })).toBe(false);
  });
  it('outside the radius: delivered', () => {
    expect(shouldSwallow(guard, { x: 100, y: 700, t: 1060, commit: true })).toBe(false);
  });
  it('after the window: delivered', () => {
    expect(shouldSwallow(guard, { x: 100, y: 600, t: 1000 + GUARD_MS, commit: true })).toBe(false);
  });
  it('a commit control at a double tap drift (30 px) in the window: swallowed', () => {
    expect(shouldSwallow(guard, { x: 100, y: 630, t: 1060, commit: true })).toBe(true);
  });
  it('a stalled main thread: the late handled tap still carries its own early timestamp, so it is swallowed', () => {
    // The handler runs 900 ms after the guard was set (the thread stalled), but the tap happened 60 ms after.
    const handledLate = { x: 100, y: 600, t: 1060, commit: true };
    expect(shouldSwallow(guard, handledLate)).toBe(true);
    // The close itself ran late (at 1500 on a busy phone): the window is still GUARD_MS from the closing
    // tap's own down, so a later deliberate tap on the same spot is delivered (M17f).
    const late = guardAt(100, 600, 1000);
    expect(late).toEqual(guard);
    expect(shouldSwallow(late, { x: 100, y: 600, t: 1000 + GUARD_MS - 1, commit: false })).toBe(true);
    expect(shouldSwallow(late, { x: 100, y: 600, t: 1600, commit: true })).toBe(false);
  });
  it('no guard, or a tap before the closing one: delivered', () => {
    expect(shouldSwallow(null, { x: 100, y: 600, t: 1060, commit: true })).toBe(false);
    expect(shouldSwallow(guard, { x: 100, y: 600, t: 990, commit: true })).toBe(false);
  });
});

describe('waitLeft (Start after a gym or a day was picked)', () => {
  const tap = { x: 100, y: 630, t: 1200, commit: true };
  it('the second half of a double tap (the same spot) is swallowed there too, never waited for', () => {
    const twice = { ...tap, y: 600 + SAME_SPOT_PX };
    expect(shouldSwallow(guard, twice, true)).toBe(true);
    expect(waitLeft(guard, twice, 1210)).toBe(0);
    expect(shouldSwallow(guard, tap, true)).toBe(false);
    expect(shouldSwallow(guard, tap)).toBe(true);
  });
  it('a tap near it, off the same spot, waits out exactly what is left of the window', () => {
    expect(waitLeft(guard, tap, 1210)).toBe(1000 + GUARD_MS - 1210);
  });
  it('handled after the window (a busy phone): at once, never a negative wait', () => {
    expect(waitLeft(guard, tap, 1900)).toBe(0);
  });
  it('a tap the guard lets through never waits: later, elsewhere, or no guard', () => {
    expect(waitLeft(guard, { ...tap, t: 1000 + GUARD_MS }, 1400)).toBe(0);
    expect(waitLeft(guard, { ...tap, y: 700 }, 1210)).toBe(0);
    expect(waitLeft(null, tap, 1210)).toBe(0);
  });
});

describe('slidFrom', () => {
  it('a wobble up to TAP_SLOP_PX is still a press; further, any way, is a slide', () => {
    const from = { x: 100, y: 50 };
    expect(slidFrom(from, 100, 50)).toBe(false);
    expect(slidFrom(from, 100 + TAP_SLOP_PX, 50)).toBe(false);
    expect(slidFrom(from, 100, 50 - TAP_SLOP_PX - 1)).toBe(true);
    expect(slidFrom(from, 100 - 8, 50 + 8)).toBe(true);
  });
});
