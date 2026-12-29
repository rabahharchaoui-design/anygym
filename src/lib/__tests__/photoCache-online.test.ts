// The signal comes back while no demo is on the screen: a kept photo that failed to draw earlier in the
// visit is used again all the same (one listener for the whole app, not one per view).
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('back online with no view mounted: the failed photo and the old answers are forgotten', async () => {
  vi.resetModules();
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  vi.stubGlobal('caches', { match: async () => new Response('p', { headers: { 'Content-Type': 'image/webp' } }) });
  const { cachedFrames, knownFrames, photoBroken, rememberFrames } = await import('../photoCache');
  photoBroken('/ex/A/0.webp');
  rememberFrames('A', [null]);
  expect(await cachedFrames([['/ex/A/0.webp']])).toEqual([null]);
  win.dispatchEvent(new Event('online'));
  expect(knownFrames('A')).toBeUndefined();
  expect(await cachedFrames([['/ex/A/0.webp']])).toEqual(['/ex/A/0.webp']);
});
