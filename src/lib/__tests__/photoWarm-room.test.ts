// Open bug TF1 (first offline demo): a full phone ends a background save quietly, and the free-room
// step leaves nothing behind that says a cleared photo is still kept.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cachedFrames, knownFrames, lookUpFrames, rememberFrames } from '../photoCache';
import { freePhotoCache, warmIsDone, warmPhotos, type CacheLike, type WarmDeps } from '../photoWarm';

afterEach(() => vi.unstubAllGlobals());

const deps = (cache: CacheLike, over: Partial<WarmDeps> = {}): WarmDeps => ({
  open: async () => cache,
  fetch: async () => new Response('x'),
  idle: async () => undefined,
  online: () => true,
  ...over,
});
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('no room', () => {
  it('a refused save stops the rest: nothing more is fetched', async () => {
    const asked: string[] = [];
    const cache: CacheLike = { match: async () => undefined, put: async () => Promise.reject(new DOMException('full', 'QuotaExceededError')) };
    const r = await warmPhotos(['1', '2', '3', '4'], deps(cache, { fetch: async (u) => (asked.push(u), new Response('x')) }), undefined, 2);
    expect(r).toMatchObject({ saved: 0, stopped: true, full: true });
    expect(warmIsDone(r)).toBe(false);
    expect(asked).toEqual(['1', '2']);
  });

  it('pictures cleared under a save: it stops and is not done, though its writes went through', async () => {
    vi.stubGlobal('caches', { delete: async () => true });
    let n = 0;
    const cache: CacheLike = { match: async () => undefined, put: async () => void (++n === 2 && (await freePhotoCache())) };
    const r = await warmPhotos(['1', '2', '3', '4'], deps(cache), undefined, 2);
    expect(r).toMatchObject({ stopped: true, full: true });
    expect(n).toBe(2);
    expect(warmIsDone(r)).toBe(false);
  });
});

describe('remembered answers', () => {
  it('a lookup under way while the pictures are cleared is asked again, never remembered as kept', async () => {
    vi.stubGlobal('caches', { delete: async () => true });
    const kept = new Set(['a.webp']);
    const holds: Array<() => void> = [];
    const match = async (u: string) => {
      const hit = kept.has(u);
      await new Promise<void>((go) => holds.push(go));
      return hit || undefined;
    };
    const got: (string | null)[][] = [];
    lookUpFrames([['a.webp']], 'k', (urls) => got.push(urls), match);
    kept.clear();
    await freePhotoCache();
    holds.shift()!();
    await tick();
    expect(got).toEqual([]);
    expect(knownFrames('k')).toBeUndefined();
    holds.shift()!();
    await tick();
    expect(got).toEqual([[null]]);
    expect(await cachedFrames([['a.webp']], async (u) => kept.has(u) || undefined)).toEqual([null]);
  });

  it('a photo saved after it was looked up offline is no longer remembered as missing', async () => {
    rememberFrames('m', [null]);
    await warmPhotos(['1'], deps({ match: async () => undefined, put: async () => undefined }));
    expect(knownFrames('m')).toBeUndefined();
  });
});
