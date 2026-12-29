import { describe, expect, it } from 'vitest';
import { cachedFrames, forgetFrames, framesKey, knownFrames, rememberFrames } from '../photoCache';

// Gate s2: offline, a demo photo is drawn only from the cache, preferred candidate first.
describe('cachedFrames', () => {
  const frames = [
    ['/ex/A/0.webp', '/ex/A/0.jpg'],
    ['/ex/A/1.webp', '/ex/A/1.jpg'],
  ];

  it('picks the first kept candidate of each frame', async () => {
    const kept = new Set(['/ex/A/0.webp', '/ex/A/1.jpg']);
    expect(await cachedFrames(frames, async (u) => kept.has(u))).toEqual(['/ex/A/0.webp', '/ex/A/1.jpg']);
  });

  it('is null for a frame the cache does not hold', async () => {
    expect(await cachedFrames(frames, async (u) => u === '/ex/A/0.jpg')).toEqual(['/ex/A/0.jpg', null]);
    expect(await cachedFrames(frames, async () => undefined)).toEqual([null, null]);
  });

  it('treats an unreadable cache as not kept, never throws', async () => {
    expect(
      await cachedFrames(frames, async () => {
        throw new Error('storage gone');
      }),
    ).toEqual([null, null]);
  });

  it('remembers answers per frame set until forgotten', () => {
    const key = framesKey(frames);
    expect(knownFrames(key)).toBeUndefined();
    rememberFrames(key, ['/ex/A/0.webp', null]);
    expect(knownFrames(key)).toEqual(['/ex/A/0.webp', null]);
    expect(framesKey([['/ex/B/0.webp']])).not.toBe(key);
    forgetFrames();
    expect(knownFrames(key)).toBeUndefined();
  });
});

// PLAN FL1 part 3: no cache lookup starts once the page is going away. Since the Grok PWA audit of
// Dec 21 the flag is the app's one page-leaving source (src/ui/pageLeaving.ts): pagehide sets it,
// pageshow or the page visible again clears it.
describe('matchCached while the page is away', () => {
  it('no Cache API call after pagehide; again after pageshow, and after visible again', async () => {
    const { vi } = await import('vitest');
    const g = globalThis as unknown as { caches?: unknown; window?: EventTarget; document?: EventTarget & { visibilityState: string } };
    const before = { caches: g.caches, window: g.window, document: g.document };
    g.window = new EventTarget();
    g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const calls: string[] = [];
    g.caches = { match: async (u: string) => (calls.push(u), new Response('x', { headers: { 'Content-Type': 'image/webp' } })) };
    try {
      vi.resetModules();
      const { cachedFrames } = await import('../photoCache');
      g.window.dispatchEvent(new Event('pagehide'));
      expect(await cachedFrames([['/a.webp']])).toBeNull();
      expect(calls).toEqual([]);
      g.window.dispatchEvent(new Event('pageshow'));
      expect(await cachedFrames([['/a.webp']])).toEqual(['/a.webp']);
      g.window.dispatchEvent(new Event('pagehide'));
      g.document.dispatchEvent(new Event('visibilitychange'));
      expect(await cachedFrames([['/b.webp']])).toEqual(['/b.webp']);
      expect(calls).toEqual(['/a.webp', '/b.webp']);
    } finally {
      g.caches = before.caches;
      g.window = before.window;
      g.document = before.document;
      vi.resetModules();
    }
  });
});
