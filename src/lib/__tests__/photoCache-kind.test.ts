// A Wi-Fi sign-in page an older build kept under a photo's address (200, text/html), or a kept file that
// does not draw, is never used as a photo offline: the next candidate is, else the frame is empty.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cachedFrames, forgetFrames, knownFrames, photoBroken, rememberFrames } from '../photoCache';

const FRAMES = [['/ex/A/0.webp', '/ex/A/0.jpg']];
const typed = (type: string) => () => new Response('x', { headers: { 'Content-Type': type } });
const keep = (kept: Record<string, () => Response>) => vi.stubGlobal('caches', { match: async (u: string) => kept[u]?.() });

afterEach(() => {
  forgetFrames();
  vi.unstubAllGlobals();
});

describe('a kept file that is no photo', () => {
  it('a web page is passed by for the JPG twin, else the frame is empty', async () => {
    keep({ '/ex/A/0.webp': typed('text/html; charset=utf-8'), '/ex/A/0.jpg': typed('image/jpeg') });
    expect(await cachedFrames(FRAMES)).toEqual(['/ex/A/0.jpg']);
    keep({ '/ex/A/0.webp': typed('text/html') });
    expect(await cachedFrames(FRAMES)).toEqual([null]);
  });

  it('a right photo is used as before', async () => {
    keep({ '/ex/A/0.webp': typed('image/webp'), '/ex/A/0.jpg': typed('image/jpeg') });
    expect(await cachedFrames(FRAMES)).toEqual(['/ex/A/0.webp']);
  });

  it('one that did not draw is passed by until the answers are forgotten (back online)', async () => {
    keep({ '/ex/A/0.webp': typed('image/webp') });
    rememberFrames('A', ['/ex/A/0.webp']);
    photoBroken('/ex/A/0.webp');
    expect(knownFrames('A')).toBeUndefined();
    expect(await cachedFrames(FRAMES)).toEqual([null]);
    expect(await cachedFrames(FRAMES)).toEqual([null]);
    forgetFrames();
    expect(await cachedFrames(FRAMES)).toEqual(['/ex/A/0.webp']);
  });
});
