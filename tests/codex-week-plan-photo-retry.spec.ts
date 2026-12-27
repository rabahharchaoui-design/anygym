import { expect, test } from './fixtures';
import { usePlan } from './workout-helpers';

// R2: an incomplete background save is retried once on the next connectivity event.
// The shared fixture fails on console errors and unhandled exceptions.
test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

test('plan photos retry a failed download and keep the photos already saved @matrix', async ({ page }) => {
  await page.addInitScript(() => {
    const state = { asks: [] as string[], failed: '', active: 0 };
    (window as any).photoRetry = state;
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: false, type: 'cellular' } }); // mobile data: only the plan's photos, the save this test is about
    Object.defineProperty(window, 'requestIdleCallback', { configurable: true, value: (cb: () => void) => setTimeout(cb, 0) });
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (!url.includes('/ex/') || !url.includes('.webp')) return original(input, init);
      state.asks.push(url);
      state.active++;
      try {
        if (!state.failed) {
          state.failed = url;
          return new Response('', { status: 503 });
        }
        return new Response('photo', { status: 200, headers: { 'Content-Type': 'image/webp' } });
      } finally { state.active--; }
    };
  });
  await usePlan(page);
  await expect.poll(() => page.evaluate(() => (window as any).photoRetry.asks.length)).toBeGreaterThan(3);
  // Wait until the initial background batches have finished, including their cache writes.
  await expect.poll(async () => page.evaluate(async () => {
    const state = (window as any).photoRetry;
    return state.active === 0 && (await (await caches.open('exercise-photos')).keys()).length === state.asks.length - 1;
  }), { timeout: 30000 }).toBe(true);
  const before = await page.evaluate(() => ({ ...(window as any).photoRetry, asks: [...(window as any).photoRetry.asks] }));
  expect(await page.evaluate(async (url) => !!(await (await caches.open('exercise-photos')).match(url)), before.failed)).toBe(false);

  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => page.evaluate(async (url) => !!(await (await caches.open('exercise-photos')).match(url)), before.failed), { timeout: 30000 }).toBe(true);
  const after = await page.evaluate(() => (window as any).photoRetry.asks as string[]);
  expect(after.filter((url: string) => url === before.failed)).toHaveLength(2);
  expect(after.length).toBe(before.asks.length + 1);
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await page.getByTestId('tab-you').tap();
  expect(await page.evaluate(() => (window as any).photoRetry.asks.length)).toBe(after.length);
});
