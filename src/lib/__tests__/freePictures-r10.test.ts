// R10 (4): on a full phone the free-room step clears every picture cache the app owns that can be
// fetched again (exercise photos, badge art, candidate photos), never the app shell, the voice clips a
// run may be playing offline, or the user's data.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHOTO_CACHE, PICTURE_CACHES, freePhotoCache } from '../photoWarm';

const config = readFileSync('vite.config.ts', 'utf8');
/** Each runtime cache of the service worker: its name and the URL rule in front of it. */
const runtime = [...config.matchAll(/urlPattern:\s*([^\n]+)\n[\s\S]*?cacheName:\s*'([^']+)'/g)].map((m) => ({ pattern: m[1]!.trim(), name: m[2]! }));
const PICTURE = /png|webp|jpe?g|avif|PHOTO_URL_PATTERN/;

afterEach(() => vi.unstubAllGlobals());

describe('free room clears every refetchable picture cache (R10 4)', () => {
  it('names every picture cache the service worker keeps, and nothing else', () => {
    expect(runtime.length).toBeGreaterThanOrEqual(5);
    const pictures = runtime.filter((r) => PICTURE.test(r.pattern)).map((r) => r.name);
    expect([...PICTURE_CACHES].sort()).toEqual([...pictures].sort());
    expect(PICTURE_CACHES).toContain(PHOTO_CACHE);
    expect(PICTURE_CACHES).toEqual(expect.arrayContaining(['exercise-photos', 'badge-art', 'stamp-art', 'candidate-photos']));
    for (const keep of ['run-voice', 'candidate-list']) expect(PICTURE_CACHES).not.toContain(keep);
    expect(PICTURE_CACHES.some((n) => /workbox|precache/.test(n))).toBe(false);
  });

  it('deletes each picture cache, and only those', async () => {
    const deleted: string[] = [];
    vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), name !== 'badge-art') });
    await expect(freePhotoCache()).resolves.toBe(true);
    expect(deleted.sort()).toEqual(['badge-art', 'candidate-photos', 'exercise-photos', 'stamp-art']);
  });

  it('one cache that fails to go does not stop the others', async () => {
    const deleted: string[] = [];
    vi.stubGlobal('caches', {
      delete: async (name: string) => {
        if (name === PICTURE_CACHES[0]) throw new Error('busy');
        deleted.push(name);
        return true;
      },
    });
    await expect(freePhotoCache()).resolves.toBe(true);
    expect(deleted.length).toBe(PICTURE_CACHES.length - 1);
  });

  it('nothing held: false; no Cache Storage: false', async () => {
    vi.stubGlobal('caches', { delete: async () => false });
    await expect(freePhotoCache()).resolves.toBe(false);
    vi.stubGlobal('caches', undefined);
    await expect(freePhotoCache()).resolves.toBe(false);
  });
});
