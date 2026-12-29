// Grok PWA audit Dec 21 (MAJOR): a cache lookup made while the page is away (pagehide: the phone was
// locked) must not be remembered as "no photo"; when the page is back it is asked again and found.
// One page-leaving source for the whole app: src/ui/pageLeaving.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ leaving: false, returns: new Set<() => void>() }));
vi.mock('../../ui/pageLeaving', () => ({
  pageLeaving: () => page.leaving,
  onPageReturn: (fn: () => void) => {
    page.returns.add(fn);
    return () => page.returns.delete(fn);
  },
  afterPageReturn: () =>
    new Promise<void>((resolve) => {
      const fn = () => (page.returns.delete(fn), resolve());
      page.returns.add(fn);
    }),
}));

const photo = () => new Response('x', { headers: { 'Content-Type': 'image/webp' } });
const g = globalThis as unknown as { caches?: unknown };
afterEach(() => {
  page.leaving = false;
  page.returns.clear();
  delete g.caches;
  vi.resetModules();
});

describe('photo lookups while the page is away', () => {
  it('a lookup while away is no answer at all (null), never "not kept"; asked again once back', async () => {
    const calls: string[] = [];
    g.caches = { match: async (u: string) => (calls.push(u), photo()) };
    const { cachedFrames } = await import('../photoCache');
    page.leaving = true;
    expect(await cachedFrames([['/ex/A/0.webp']])).toBeNull();
    expect(calls).toEqual([]);
    page.leaving = false;
    expect(await cachedFrames([['/ex/A/0.webp']])).toEqual(['/ex/A/0.webp']);
  });

  it('an empty answer that arrives after the page started leaving is not kept as an answer', async () => {
    let answer: (v: unknown) => void = () => {};
    g.caches = { match: () => new Promise((r) => (answer = r)) };
    const { cachedFrames } = await import('../photoCache');
    const asked = cachedFrames([['/ex/B/0.webp']]);
    page.leaving = true;
    answer(undefined);
    expect(await asked).toBeNull();
  });

  it('a real "not in the cache" is still an answer', async () => {
    g.caches = { match: async () => undefined };
    const { cachedFrames } = await import('../photoCache');
    expect(await cachedFrames([['/ex/C/0.webp']])).toEqual([null]);
  });
});

describe('lookUpFrames (what usePhotos and useCachedArt use)', () => {
  it('cut short while away: no answer kept, asked again once back, then found and remembered', async () => {
    g.caches = { match: async () => photo() };
    const { lookUpFrames, knownFrames } = await import('../photoCache');
    const done = vi.fn();
    page.leaving = true;
    lookUpFrames([['/ex/D/0.webp']], 'D', done);
    await vi.waitFor(() => expect(page.returns.size).toBe(1));
    expect(done).not.toHaveBeenCalled();
    expect(knownFrames('D')).toBeUndefined();
    page.leaving = false;
    for (const fn of [...page.returns]) fn();
    await vi.waitFor(() => expect(done).toHaveBeenCalledWith(['/ex/D/0.webp']));
    expect(knownFrames('D')).toEqual(['/ex/D/0.webp']);
    expect(page.returns.size).toBe(0);
  });

  it('a normal visit: answered once, nothing waits for the page to come back', async () => {
    let n = 0;
    g.caches = { match: async () => (n++, undefined) };
    const { lookUpFrames } = await import('../photoCache');
    const done = vi.fn();
    lookUpFrames([['/ex/E/0.webp']], 'E', done);
    await vi.waitFor(() => expect(done).toHaveBeenCalledWith([null]));
    expect(page.returns.size).toBe(0);
    expect(n).toBe(1);
  });
});
