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

// PLAN FL1 part 3: no cache lookup starts once the page is going away.
describe('matchCached while the page unloads', () => {
  it('does not call the Cache API after pagehide, and does again after pageshow', async () => {
    const { matchCached, setUnloading } = await import('../photoCache');
    const calls: string[] = [];
    const g = globalThis as unknown as { caches?: unknown };
    const before = g.caches;
    g.caches = { match: async (u: string) => (calls.push(u), 'hit') };
    try {
      setUnloading(true);
      expect(await matchCached('/a.webp')).toBeUndefined();
      expect(calls).toEqual([]);
      setUnloading(false);
      expect(await matchCached('/a.webp')).toBe('hit');
      expect(calls).toEqual(['/a.webp']);
    } finally {
      g.caches = before;
      setUnloading(false);
    }
  });

  it('pagehide and pageshow set and clear it', async () => {
    const { vi } = await import('vitest');
    const g = globalThis as unknown as { caches?: unknown; window?: unknown };
    const before = { caches: g.caches, window: g.window };
    const on = new Map<string, () => void>();
    g.window = { addEventListener: (type: string, fn: () => void) => on.set(type, fn) };
    let n = 0;
    g.caches = { match: async () => (n++, 'hit') };
    try {
      vi.resetModules();
      const { matchCached } = await import('../photoCache');
      on.get('pagehide')!();
      expect(await matchCached('/b.webp')).toBeUndefined();
      on.get('pageshow')!();
      expect(await matchCached('/b.webp')).toBe('hit');
      expect(n).toBe(1);
    } finally {
      g.caches = before.caches;
      g.window = before.window;
    }
  });
});
