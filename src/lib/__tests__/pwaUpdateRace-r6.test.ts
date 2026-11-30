// PLAN R6 (3): an update waiting to apply never lands on a workout or run (SPEC 1.7, 13). Activity is
// read again right before the new version is applied; one that began meanwhile keeps it waiting behind
// "Update ready", which applies once nothing is active (Finish, then the tap) or on the next cold open.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyUpdate, applyWhenIdle, isUpdateReady, setUpdateReady, type Activity } from '../pwaUpdate';

const idle: Activity = { workout: false, run: false };
const lifting: Activity = { workout: true, run: false };
/** A check that answers `answers` in turn, then the last one again. */
const answers = (...a: Activity[]) => {
  let i = 0;
  return vi.fn(async () => a[Math.min(i++, a.length - 1)]!);
};
afterEach(() => setUpdateReady(null));

describe('applying a waiting update (PLAN R6 3)', () => {
  it('idle: applies at once', async () => {
    const apply = vi.fn();
    expect(await applyWhenIdle(answers(idle), apply)).toBe(true);
    expect(apply).toHaveBeenCalledOnce();
    expect(isUpdateReady()).toBe(false);
  });

  it('a workout started between "need refresh" and the apply keeps it waiting', async () => {
    const apply = vi.fn();
    const check = answers(idle, lifting);
    expect(await applyWhenIdle(check, apply)).toBe(false);
    expect(check).toHaveBeenCalledTimes(2);
    expect(apply).not.toHaveBeenCalled();
    expect(isUpdateReady()).toBe(true);
  });

  it('a workout or run going (the countdown counts as a run) keeps it waiting', async () => {
    const apply = vi.fn();
    expect(await applyWhenIdle(answers({ workout: false, run: true }), apply)).toBe(false);
    expect(apply).not.toHaveBeenCalled();
    expect(isUpdateReady()).toBe(true);
  });

  it('an unreadable state counts as active', async () => {
    const apply = vi.fn();
    expect(await applyWhenIdle(() => Promise.reject(new Error('db')), apply)).toBe(false);
    expect(apply).not.toHaveBeenCalled();
  });

  it('applies after Finish: the held update goes once nothing is active', async () => {
    const apply = vi.fn();
    const check = answers(lifting);
    expect(await applyWhenIdle(check, apply)).toBe(false);
    expect(await applyUpdate()).toBe(false);
    check.mockImplementation(async () => idle);
    expect(await applyUpdate()).toBe(true);
    expect(apply).toHaveBeenCalledOnce();
  });
});
