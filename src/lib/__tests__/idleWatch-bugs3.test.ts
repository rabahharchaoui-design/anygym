// R10 (3) follow-up (fix-bugs-1211b): a new version that took over the page during a workout or run
// reloads once at the first idle moment after it. The watch used to listen for 'hashchange', which the
// app's HashRouter never fires (it moves with history.pushState), so Finish or the run's end did not
// tick it: only the 15 s timer or a trip to the background did. Now the app shell reports each screen
// and activity change, and Back or Forward (popstate) counts too.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { activityMoment, idleWatch, WATCH_MS } from '../idleWatch';
import { setUpdateReady, takeoverReloader, type Activity } from '../pwaUpdate';

function page() {
  const win = Object.assign(new EventTarget(), { setInterval: vi.fn(() => 7), clearInterval: vi.fn() });
  const doc = new EventTarget();
  return { win, doc };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => setUpdateReady(null));

describe('idleWatch', () => {
  it('ticks on an app moment, coming back, Back, and the timer; nothing after stop', () => {
    const { win, doc } = page();
    const tick = vi.fn();
    const stop = idleWatch(win, doc)(tick);
    expect(win.setInterval).toHaveBeenCalledWith(tick, WATCH_MS);
    activityMoment();
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('popstate'));
    expect(tick).toHaveBeenCalledTimes(3);
    stop();
    expect(win.clearInterval).toHaveBeenCalledWith(7);
    activityMoment();
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('popstate'));
    expect(tick).toHaveBeenCalledTimes(3);
  });

  it('a takeover during a workout reloads at the moment Finish is reported, never before, once', async () => {
    const { win, doc } = page();
    let now: Activity = { workout: true, run: false };
    const reload = vi.fn();
    const onTakeover = takeoverReloader(async () => now, reload, idleWatch(win, doc));
    expect(await onTakeover()).toBe(false);
    activityMoment(); // a screen change mid workout
    await flush();
    expect(reload).not.toHaveBeenCalled();
    now = { workout: false, run: false }; // Finish saved: the app shell sees the workout end
    activityMoment();
    await flush();
    expect(reload).toHaveBeenCalledOnce();
    activityMoment();
    await flush();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('a takeover during a run waits through it and reloads at the run end moment', async () => {
    const { win, doc } = page();
    let now: Activity = { workout: false, run: true };
    const reload = vi.fn();
    await takeoverReloader(async () => now, reload, idleWatch(win, doc))();
    activityMoment();
    await flush();
    expect(reload).not.toHaveBeenCalled();
    now = { workout: false, run: false };
    activityMoment();
    await flush();
    expect(reload).toHaveBeenCalledOnce();
  });
});
