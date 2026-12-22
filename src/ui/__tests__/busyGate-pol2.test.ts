// PLAN POL2: button to progress. The bar shows only once work outlasts the beat, and goes the moment it ends.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { busyGate } from '../busyGate';
import { BUSY } from '../motion';

describe('busy gate (PLAN POL2)', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('work that ends inside the beat never shows the bar (a fast save does not flicker)', () => {
    const seen: boolean[] = [];
    const g = busyGate((s) => seen.push(s));
    g.update(true);
    vi.advanceTimersByTime(BUSY.delayMs - 1);
    g.update(false);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([false]);
  });

  it('longer work shows it after the beat, and hides it the moment the work ends', () => {
    const seen: boolean[] = [];
    const g = busyGate((s) => seen.push(s));
    g.update(true);
    vi.advanceTimersByTime(BUSY.delayMs);
    expect(seen).toEqual([true]);
    g.update(true); // still running: no second timer, nothing new
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([true]);
    g.update(false);
    expect(seen).toEqual([true, false]);
  });

  it('the beat is a motion token of about 150 ms; disposing stops a waiting timer', () => {
    expect(BUSY.delayMs).toBeGreaterThanOrEqual(120);
    expect(BUSY.delayMs).toBeLessThanOrEqual(200);
    const seen: boolean[] = [];
    const g = busyGate((s) => seen.push(s));
    g.update(true);
    g.dispose();
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([]);
  });
});
