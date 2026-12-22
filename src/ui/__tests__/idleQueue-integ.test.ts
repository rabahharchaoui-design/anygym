// Integration fix (Dec 21): PERF1's idle warm-ups fail quietly. A warm-up whose fetch fails (the phone
// went offline while it was on its way) logs nothing, is tried again later through the queue (never
// while offline), at most MAX_TRIES times; a lazy screen's preload never rejects.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idleQueue, MAX_TRIES } from '../idleQueue';
import { lazyScreen } from '../../components/LazyScreen';

vi.mock('../../pwa', () => ({ appActivity: () => undefined }));

const setOnline = (onLine: boolean) => vi.stubGlobal('navigator', { onLine });

describe('idle queue warm-ups (PERF1, integration fix)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setOnline(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('a failed warm-up logs nothing and is tried again once the phone is back online', async () => {
    const errors = vi.spyOn(console, 'error');
    const warns = vi.spyOn(console, 'warn');
    let calls = 0;
    const job = vi.fn(() => {
      calls++;
      if (calls === 1) {
        setOnline(false); // the switch lands while the fetch is on its way
        return Promise.reject(new Error('Load failed'));
      }
      return Promise.resolve(true);
    });
    const q = idleQueue(() => false);
    q.add([['badges', job]]);
    await vi.advanceTimersByTimeAsync(500);
    expect(job).toHaveBeenCalledTimes(1);
    // Offline: it waits, never fetching.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(job).toHaveBeenCalledTimes(1);
    setOnline(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(job).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(job).toHaveBeenCalledTimes(2);
    expect(errors).not.toHaveBeenCalled();
    expect(warns).not.toHaveBeenCalled();
  });

  it('a warm-up that resolves false failed too; it is tried at most MAX_TRIES times, then left to its screen', async () => {
    const job = vi.fn(() => Promise.resolve(false));
    const q = idleQueue(() => false);
    q.add([['lift', job]]);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(job).toHaveBeenCalledTimes(MAX_TRIES);
  });

  it("a lazy screen's preload never rejects: false when its file could not be fetched, true once it is here", async () => {
    let fail = true;
    const screen = lazyScreen(() => (fail ? Promise.reject(new Error('Load failed')) : Promise.resolve(() => null)));
    await expect(screen.preload()).resolves.toBe(false);
    fail = false;
    await expect(screen.preload()).resolves.toBe(true);
  });
});
