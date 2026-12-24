// Bug hunt Dec 24, item 4: the plan viewer says "each side" for a one sided move, as the workout does,
// and the line still fits the phone.
import { expect, test } from './fixtures';
import { watchErrors } from './workout-helpers';

test('a one sided plan item reads "each side" in the plan viewer and fits', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/plans/hotel-gym-3-day');
  const lunge = page.locator('[data-testid^="plan-item-"]').filter({ hasText: 'Dumbbell Lunges' }).first();
  await expect(lunge).toContainText('3 sets × 8 to 12 reps each side · 90 s rest');
  await lunge.scrollIntoViewIfNeeded();
  const box = (await lunge.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  // Nothing in the page scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // A two sided move keeps its line as it was.
  await expect(page.locator('[data-testid^="plan-item-"]').filter({ hasText: 'Dumbbell Bench Press' }).first()).not.toContainText('each side');
  expect(errors).toEqual([]);
});
