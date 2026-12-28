import { test, expect } from './fixtures';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../src/lib/run/voice/manifest.json', import.meta.url), 'utf8')); 

// R4 (3): opening Run without a connection defers the voice pack until connectivity returns.
// The shared fixture checks for console errors and unhandled exceptions throughout the test.
test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

test('Run saves the voice pack after opening offline, and does not save it twice @matrix', async ({ page }) => {
  await page.addInitScript(() => {
    const state = { online: false, asks: [] as string[] };
    (window as unknown as { voiceTest: typeof state }).voiceTest = state;
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => state.online });
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: false } });
    Object.defineProperty(window, 'requestIdleCallback', { configurable: true, value: (cb: () => void) => setTimeout(cb, 0) });
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/voice/')) {
        state.asks.push(url);
        return Promise.resolve(new Response('clip', { status: 200, headers: { 'Content-Type': 'audio/mp4' } }));
      }
      return fetchOriginal(input, init);
    };
  });
  await page.goto('./#/run');
  await expect(page.getByRole('heading', { name: 'Run With Me' })).toBeVisible();
  await expect(page.getByTestId('run-start')).toBeVisible();
  expect(await page.evaluate(() => (window as any).voiceTest.asks)).toEqual([]);
  expect(await page.evaluate(() => caches.has('run-voice'))).toBe(false);

  await page.evaluate(() => {
    (window as any).voiceTest.online = true;
    window.dispatchEvent(new Event('online'));
  });
  const clipCount = Object.keys(manifest.clips).length;
  await expect.poll(async () => page.evaluate(async () => (await (await caches.open('run-voice')).keys()).length)).toBe(clipCount);
  expect(await page.evaluate(() => (window as any).voiceTest.asks.length)).toBe(clipCount);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('pageshow'));
  });
  await page.getByTestId('tab-you').tap();
  await page.goto('./#/run');
  await expect(page.getByTestId('run-start')).toBeVisible();
  expect(await page.evaluate(() => (window as any).voiceTest.asks.length)).toBe(clipCount);
});
