import { test, expect } from './fixtures';
import { largestTextFor } from './helpers/fit';
import { usePlan } from './workout-helpers';

// TF1 carry-over 6 (Dec 24 leftover): the workout day list says "each side" for a one sided move, as
// the exercise card and the plan viewer do, and the longer line still fits at the largest text.
test('the day list says each side for a one sided move, and it fits at the largest text @matrix', async ({ page }) => {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const row = page.getByTestId('row-cross-body-mountain-climber');
  await row.scrollIntoViewIfNeeded();
  await expect(row).toContainText('3 sets × 20 each side');
  await expect(row).toHaveAttribute('aria-label', /^Cross Body Mountain Climber, 3 sets × 20 each side/);
  await expect(page.getByTestId('row-barbell-back-squat')).not.toContainText('each side');
  const undo = await largestTextFor(page);
  const box = await row.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const spill = Array.from(el.querySelectorAll<HTMLElement>('span')).filter((s) => s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > r.right + 1);
    return { spill: spill.map((s) => s.textContent), right: r.right, width: window.innerWidth, scroll: document.documentElement.scrollWidth };
  });
  expect(box.spill, 'nothing in the row runs past it').toEqual([]);
  expect(box.scroll, 'no sideways scroll').toBeLessThanOrEqual(box.width);
  await undo();
});
