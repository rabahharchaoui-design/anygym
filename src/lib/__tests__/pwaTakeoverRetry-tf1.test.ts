// TF1 (Codex bug hunts Dec 23, item 3): the claimed order. A new version is applied while idle, a
// workout starts, then the new version takes over: the reload waits for Finish (never under the
// workout), the page's files are now gone, and a screen that could not load comes back on Try again
// by a reload (with or without signal), except while a run is on.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity } from '../pwaUpdate';

const idle: Activity = { workout: false, run: false };
const workout: Activity = { workout: true, run: false };
const run: Activity = { workout: false, run: true };

let mod: typeof import('../pwaUpdate');
let retry: typeof import('../loadRetry');
beforeEach(async () => {
  vi.resetModules();
  mod = await import('../pwaUpdate');
  retry = await import('../loadRetry');
});

describe('applied while idle, a workout starts, then the takeover', () => {
  it('applies, keeps the page under the workout, and marks its files gone', async () => {
    let now = idle;
    const check = vi.fn(async () => now);
    const applyNow = vi.fn(() => void (now = workout)); // Start lands between the apply and the takeover
    expect(await mod.applyWhenIdle(check, applyNow)).toBe(true);
    expect(mod.pageFilesGone()).toBe(false);
    const reload = vi.fn();
    const onTakeover = mod.takeoverReloader(check, reload, () => () => {});
    expect(await onTakeover()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(mod.pageFilesGone()).toBe(true);
  });
});

describe('Try again on a screen whose file could not load', () => {
  it('before any takeover: unchanged (offline or under a workout asks again in place)', () => {
    expect(retry.retryWay(false, idle)).toBe('in-place');
    expect(retry.retryWay(true, workout)).toBe('in-place');
    expect(retry.retryWay(true, idle)).toBe('reload');
  });
  it('after a takeover: reloads under a workout, with or without signal; never under a run or an unreadable state', () => {
    expect(retry.retryWay(false, workout, true)).toBe('reload');
    expect(retry.retryWay(true, workout, true)).toBe('reload');
    expect(retry.retryWay(false, idle, true)).toBe('reload');
    expect(retry.retryWay(false, run, true)).toBe('in-place');
    expect(retry.retryWay(true, { workout: true, run: true }, true)).toBe('in-place');
    expect(retry.retryWay(false, null, true)).toBe('in-place');
  });
  it('retryLoad reads the activity offline once the files are gone, and reloads', async () => {
    const reload = vi.fn();
    const inPlace = vi.fn();
    const check = vi.fn(async () => workout);
    expect(await retry.retryLoad(false, check, reload, inPlace, true)).toBe('reload');
    expect(check).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
    expect(inPlace).not.toHaveBeenCalled();
  });
  it('offline before a takeover: no read, asks again in place', async () => {
    const check = vi.fn(async () => idle);
    const inPlace = vi.fn();
    expect(await retry.retryLoad(false, check, vi.fn(), inPlace)).toBe('in-place');
    expect(check).not.toHaveBeenCalled();
    expect(inPlace).toHaveBeenCalledOnce();
  });
});
