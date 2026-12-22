// Grok PWA audit Dec 21: a background save stopped by pagehide also goes on when the page comes back
// only as visible again (no pageshow): src/ui/pageLeaving.ts announces that return.
import { describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ returns: new Set<() => void>() }));
vi.mock('../../ui/pageLeaving', () => ({
  onPageReturn: (fn: () => void) => {
    page.returns.add(fn);
    return () => page.returns.delete(fn);
  },
}));

import { warmAcrossPageHide } from '../warmAcrossPageHide';

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

describe('warmAcrossPageHide on a return without pageshow', () => {
  it('stopped by pagehide, it goes on when the page is visible again; the stop for good unsubscribes', async () => {
    const win = new EventTarget() as unknown as Window;
    const kept = new Set<number>();
    let starts = 0;
    const go = async (signal: AbortSignal) => {
      starts++;
      for (let i = 0; i < 6; i++) {
        if (signal.aborted) return { stopped: true };
        if (kept.has(i)) continue;
        await flush();
        if (signal.aborted) return { stopped: true };
        kept.add(i);
      }
      return { stopped: false };
    };
    const stop = warmAcrossPageHide(go, win);
    await flush();
    win.dispatchEvent(new Event('pagehide'));
    await flush();
    await flush();
    expect(kept.size).toBeLessThan(6);
    for (const fn of [...page.returns]) fn();
    await vi.waitFor(() => expect(kept.size).toBe(6));
    expect(starts).toBe(2);
    stop();
    expect(page.returns.size).toBe(0);
  });
});
