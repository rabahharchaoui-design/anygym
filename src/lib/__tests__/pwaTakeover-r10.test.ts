// R10 (3): a new version that has already taken over the page (its old files are gone) is reloaded
// once, at the first moment nothing is active: right away when idle; after Finish when a workout
// began during the activity read; after the run when a run or its countdown is on. Never during a
// workout, run or countdown, never twice, never in a loop.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyUpdate, isUpdateReady, setUpdateReady, takeoverAction, takeoverReloader, type Activity } from '../pwaUpdate';

const idle: Activity = { workout: false, run: false };
const workout: Activity = { workout: true, run: false };
const run: Activity = { workout: false, run: true };

/** Activity answers in order; the last one repeats. */
function reads(...seq: Activity[]) {
  const left = [...seq];
  const check = vi.fn(async () => (left.length > 1 ? left.shift()! : left[0]!));
  return { check, set: (...next: Activity[]) => left.splice(0, left.length, ...next) };
}
/** A watcher the test ticks by hand (pwa.ts: a timer, coming back to the app, a screen change). */
function watcher() {
  let tick: (() => void) | null = null;
  const stop = vi.fn(() => void (tick = null));
  const watch = vi.fn((t: () => void) => ((tick = t), stop));
  return { watch, stop, tick: async () => { tick?.(); await new Promise((r) => setTimeout(r, 0)); }, watching: () => tick !== null };
}

afterEach(() => setUpdateReady(null));

describe('takeoverAction (pure)', () => {
  it('nothing taken over, or already reloaded: nothing', () => {
    expect(takeoverAction({ pending: false, reloaded: false }, idle)).toBe('nothing');
    expect(takeoverAction({ pending: true, reloaded: true }, idle)).toBe('nothing');
  });
  it('taken over: reload when idle, wait under a workout, a run or its countdown, or an unreadable state', () => {
    expect(takeoverAction({ pending: true, reloaded: false }, idle)).toBe('reload');
    expect(takeoverAction({ pending: true, reloaded: false }, workout)).toBe('wait');
    expect(takeoverAction({ pending: true, reloaded: false }, run)).toBe('wait');
    expect(takeoverAction({ pending: true, reloaded: false }, { workout: true, run: true })).toBe('wait');
  });
});

describe('takeoverReloader (R10 3)', () => {
  it('took over while idle: reloads now, once, and watches nothing', async () => {
    const a = reads(idle);
    const w = watcher();
    const reload = vi.fn();
    const onTakeover = takeoverReloader(a.check, reload, w.watch);
    expect(await onTakeover()).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(w.watch).not.toHaveBeenCalled();
    expect(await onTakeover()).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('took over, a workout began during the read: waits, never reloads mid workout, reloads once after Finish', async () => {
    const a = reads(idle, workout); // the second read sees the workout that just began
    const w = watcher();
    const reload = vi.fn();
    expect(await takeoverReloader(a.check, reload, w.watch)()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(isUpdateReady()).toBe(true);
    expect(w.watching()).toBe(true);
    for (let i = 0; i < 3; i++) await w.tick();
    expect(reload).not.toHaveBeenCalled();
    a.set(idle); // Finish
    await w.tick();
    expect(reload).toHaveBeenCalledOnce();
    expect(w.stop).toHaveBeenCalledOnce();
    await w.tick();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('took over during a run countdown: waits through the countdown and the run, reloads once after', async () => {
    const a = reads(run);
    const w = watcher();
    const reload = vi.fn();
    expect(await takeoverReloader(a.check, reload, w.watch)()).toBe(false);
    await w.tick();
    await w.tick();
    expect(reload).not.toHaveBeenCalled();
    a.set(idle, run); // the run ends, then a new countdown begins between the two reads: still waits
    await w.tick();
    expect(reload).not.toHaveBeenCalled();
    a.set(idle);
    await w.tick();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('an unreadable state counts as active', async () => {
    const check = vi.fn(async (): Promise<Activity> => { throw new Error('locked'); });
    const w = watcher();
    const reload = vi.fn();
    expect(await takeoverReloader(check, reload, w.watch)()).toBe(false);
    await w.tick();
    expect(reload).not.toHaveBeenCalled();
  });

  it('the Update ready tap reloads once and stops the watching; later ticks do nothing', async () => {
    const a = reads(workout);
    const w = watcher();
    const reload = vi.fn();
    await takeoverReloader(a.check, reload, w.watch)();
    expect(await applyUpdate()).toBe(false); // still in the workout
    a.set(idle);
    expect(await applyUpdate()).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(w.stop).toHaveBeenCalledOnce();
    await w.tick();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ticks that overlap and a second takeover call never reload twice or watch twice', async () => {
    const a = reads(workout);
    const w = watcher();
    const reload = vi.fn();
    const onTakeover = takeoverReloader(a.check, reload, w.watch);
    await onTakeover();
    await onTakeover();
    expect(w.watch).toHaveBeenCalledOnce();
    a.set(idle);
    await Promise.all([w.tick(), w.tick(), w.tick()]);
    expect(reload).toHaveBeenCalledOnce();
  });
});
