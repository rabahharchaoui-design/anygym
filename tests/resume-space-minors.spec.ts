import { expect, test } from './fixtures';
import { largestTextExact } from './helpers/largeText';
import { live, move, startRun, wake } from './helpers/run';

// Weekly minors 1 (Dec 23): at the largest text on iPhone SE the "Run in progress" bar grows to two
// lines. The space kept for it (under page content and under a toast on a tab root) follows the
// bar's real height, so a message above it is never covered. Default text: the same 60 px as before.

const rect = (page: import('./fixtures').Page, sel: string) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

test('the space above the run bar follows its height, also when it grows to two lines', async ({ page, context }) => {
  const r = await startRun(page, context);
  await move(r, 2);
  await wake(page);
  await page.getByTestId('live-hide').tap();
  await expect(live(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'You' }).tap();
  const bar = page.getByTestId('run-bar');
  await expect(bar).toBeVisible();
  // Default text: one line, the space as it always was (52 px bar + 8 px).
  const before = await bar.boundingBox();
  expect(before!.height).toBeLessThan(60);
  const anchor0 = await rect(page, '[data-toast-anchor]');
  expect(anchor0.bottom).toBeLessThanOrEqual(before!.y + 0.5);
  // The phone's larger accessibility sizes: 130% at a time until the bar wraps to two lines (about
  // 170% on a 375 wide phone, more on a 440 wide one, where one line still fits at 170%).
  for (let i = 0; i < 4 && (await bar.boundingBox())!.height <= 60; i++) await largestTextExact(page);
  await expect.poll(async () => (await bar.boundingBox())!.height).toBeGreaterThan(60);
  const grown = (await bar.boundingBox())!;
  // A toast sits above the bar's real top, and the page's own end keeps clear of it.
  await expect.poll(async () => (await rect(page, '[data-toast-anchor]')).bottom).toBeLessThanOrEqual(grown.y + 0.5);
  const viewH = page.viewportSize()!.height;
  const pad = await page.locator('[data-scroller]').first().evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  expect(pad).toBeGreaterThanOrEqual(viewH - grown.y);
});
