// PLAN 7.5, found by the monkey (tests/monkey.spec.ts, Today, seed 211, Pixel 7): a swipe that ends where
// a sheet's Close was tapped a moment ago.
import { collectedErrors, expect, test } from './fixtures';
import { stillBox } from './helpers/touch';
import { touchSwipe } from './helpers/touchSwipe';

test('close a sheet, then scroll at once past the same spot: no console error @matrix', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium takes real scrolling touches here');
  // The page always scrolled; the console logged "Ignored attempt to cancel a touchend event with
  // cancelable=false" (SPEC 13.3: a fail), because the guard (src/ui/swallowTap.ts) cancelled that lift
  // as the second half of a double tap without asking whether the browser still allows it.
  await page.goto('./#/settings');
  await page.getByRole('main').getByRole('button', { name: /^Report a problem/ }).tap();
  const close = await stillBox(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).first());
  const x = close.x + close.width / 2;
  const y = close.y + close.height / 2;
  await page.touchscreen.tap(x, y);
  await touchSwipe(page, { x, y: y + 200, dx: 0, dy: -200 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(collectedErrors()).toEqual([]);
});
