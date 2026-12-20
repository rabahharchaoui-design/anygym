// Grok PWA audit Dec 20: the page that was being left (pagehide: iOS fires it when the app goes to
// the background) is in use again on pageshow or on visibilitychange to visible, and whoever
// swallowed a failure meanwhile hears about it once.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const g = globalThis as unknown as { window?: EventTarget; document?: EventTarget & { visibilityState: string } };

beforeEach(() => {
  g.window = new EventTarget();
  g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
});
afterEach(() => {
  delete g.window;
  delete g.document;
  vi.resetModules();
});

describe('pageLeaving', () => {
  it('pagehide, then visible again: in use again, and the return is heard once', async () => {
    const p = await import('../pageLeaving');
    const heard = vi.fn();
    p.onPageReturn(heard);
    const next = p.afterPageReturn();
    g.window!.dispatchEvent(new Event('pagehide'));
    expect(p.pageLeaving()).toBe(true);
    g.document!.dispatchEvent(new Event('visibilitychange'));
    expect(p.pageLeaving()).toBe(false);
    await next;
    expect(heard).toHaveBeenCalledTimes(1);
    // A second visible event without leaving first is not a return.
    g.document!.dispatchEvent(new Event('visibilitychange'));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('pageshow brings it back too', async () => {
    const p = await import('../pageLeaving');
    g.window!.dispatchEvent(new Event('pagehide'));
    g.window!.dispatchEvent(new Event('pageshow'));
    expect(p.pageLeaving()).toBe(false);
  });
});
