// Grok PWA audit Dec 20 (MAJOR): the drawings' download fails while the app is in the background
// (after pagehide, so the failure is swallowed as "the page is leaving"). When the page comes back
// in the same visit, the state must leave 'wait': loaded after a retry, or 'failed' (the card then
// shows its words and empty slots). It must never stay 'wait', which hides the card.
import { afterEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ leaving: false, returns: new Set<() => void>() }));
vi.mock('../../../ui/pageLeaving', () => ({
  pageLeaving: () => page.leaving,
  onPageReturn: (fn: () => void) => {
    page.returns.add(fn);
    return () => page.returns.delete(fn);
  },
}));
vi.mock('../FreshBody', () => {
  throw new Error('fetch failed');
});

const comeBack = () => {
  page.leaving = false;
  for (const fn of [...page.returns]) fn();
};

afterEach(() => {
  page.leaving = false;
  page.returns.clear();
  vi.resetModules();
});

describe('freshBodyLoad: a failure swallowed while the page was hidden', () => {
  it('leaves wait when the page comes back', async () => {
    const load = await import('../freshBodyLoad');
    page.leaving = true;
    await load.loadFreshBody();
    expect(load.freshBodyState()).toBe('wait');
    comeBack();
    await vi.waitFor(() => expect(load.freshBodyState()).toBe('failed'));
  });
});
