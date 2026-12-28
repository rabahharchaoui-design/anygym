import { allowConsoleErrors, collectedErrors, expect, isNavigationNoise, STOPPED_CONTEXT, test, type Page } from './fixtures';

// PLAN FL1 part 3 (orchestrator, Dec 9): the fixture ignores exactly `pageerror: Context is stopped`
// and only while that page is navigating (WebKit's in flight Cache API lookup on the old document).
// Every other page error, and the same message at any other time, still fails a test.

test('the rule: only that exact message, only while navigating', () => {
  expect(isNavigationNoise(STOPPED_CONTEXT, true)).toBe(true);
  expect(isNavigationNoise(STOPPED_CONTEXT, false)).toBe(false);
  expect(isNavigationNoise('Context is stopped.', true)).toBe(false);
  expect(isNavigationNoise('TypeError: Context is stopped', true)).toBe(false);
  expect(isNavigationNoise('ResizeObserver loop completed with undelivered notifications.', true)).toBe(false);
});

/** The old document throws `message` as the reload starts (beforeunload: Chromium drops an error thrown in
 *  pagehide, so on Android neither test proved anything; both engines report this one). */
async function throwOnReload(page: Page, message: string) {
  await page.goto('./');
  await page.evaluate((m) =>
    window.addEventListener('beforeunload', () => {
      throw new Error(m);
    }),
  message);
  const own: string[] = [];
  page.on('pageerror', (e) => own.push(e.message));
  await page.reload();
  await page.waitForTimeout(300);
  return own;
}

test('during a reload: "Context is stopped" from the old page is not an error, for the fixture or a spec listener', async ({ page }) => {
  const own = await throwOnReload(page, STOPPED_CONTEXT);
  expect(own).toEqual([]);
  expect(collectedErrors()).toEqual([]);
});

test('during a reload: any other page error still fails', async ({ page }) => {
  const own = await throwOnReload(page, 'Something else broke');
  expect(own).toEqual(['Something else broke']);
  expect(collectedErrors()).toEqual(['pageerror: Something else broke']);
  allowConsoleErrors(/^pageerror: Something else broke$/);
});

test('outside a navigation: "Context is stopped" still fails', async ({ page }) => {
  await page.goto('./');
  await page.waitForLoadState('load');
  const own: string[] = [];
  page.on('pageerror', (e) => own.push(e.message));
  await page.evaluate((m) => void setTimeout(() => { throw new Error(m); }), STOPPED_CONTEXT);
  await expect.poll(() => own).toEqual([STOPPED_CONTEXT]);
  expect(collectedErrors()).toEqual([`pageerror: ${STOPPED_CONTEXT}`]);
  allowConsoleErrors(/^pageerror: Context is stopped$/);
});
