// Open bug Dec 8 (Grok pwa 1208-0119): after the free-room step clears the picture caches, no
// remembered offline answer may still point at a deleted file; a kept photo that fails to load makes
// the views ask the cache again.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { freePhotoCache } from '../photoWarm';
import { knownFrames, rememberFrames } from '../photoCache';
import { photoCacheLost } from '../../hooks/usePhotos';

afterEach(() => vi.unstubAllGlobals());

describe('cleared picture caches forget the offline answers', () => {
  it('freePhotoCache forgets every remembered frame answer', async () => {
    vi.stubGlobal('caches', { delete: async () => true });
    rememberFrames('a.webp|a.jpg', ['a.webp']);
    expect(knownFrames('a.webp|a.jpg')).toEqual(['a.webp']);
    await freePhotoCache();
    expect(knownFrames('a.webp|a.jpg')).toBeUndefined();
  });

  it('a kept photo that failed to load forgets the answers too', () => {
    rememberFrames('b.webp|b.jpg', ['b.webp']);
    photoCacheLost('b.webp');
    expect(knownFrames('b.webp|b.jpg')).toBeUndefined();
  });
});
