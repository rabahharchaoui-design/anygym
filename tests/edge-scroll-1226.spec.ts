import { expect, test, type Page } from './fixtures';
import { touchSwipe } from './helpers/touchSwipe';
import { navIdle } from './workout-helpers';

// SPEC 13.4 (long content scrolls) and 23.1 (the edge swipe Back) share the left 20 px: a finger that
// goes up or down there scrolls the page, one that goes right goes back, one that hardly moves taps.

async function openPlan(page: Page) {
  await page.goto('./#/plans');
  await page.getByTestId('plan-five-day-split').tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Classic 5 Day Split' })).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await navIdle(page);
}
const top = (page: Page) => page.locator('main').evaluate((el) => el.scrollTop);

/** Every point of the edge is a button that says when it was pressed. */
const probe = (page: Page) =>
  page.getByTestId('edge-swipe').evaluate((strip) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', 'Edge probe');
    b.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:20px;z-index:1;opacity:0';
    b.addEventListener('click', () => b.setAttribute('data-pressed', 'yes'));
    strip.parentElement!.insertBefore(b, strip);
  });

test('a finger going up the left edge scrolls the page, presses nothing, and Back still swipes @matrix', async ({ page }) => {
  await openPlan(page);
  expect(await top(page)).toBe(0);
  await touchSwipe(page, { x: 8, y: 480, dx: 3, dy: -240, steps: 12, stepMs: 20 });
  await expect.poll(() => top(page)).toBeGreaterThan(120);
  // Nothing is left half swiped.
  await expect(page.locator('main')).toHaveCount(1);
  expect(await page.locator('main').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  // And down again.
  const was = await top(page);
  await touchSwipe(page, { x: 8, y: 240, dx: 3, dy: 120, steps: 8, stepMs: 20 });
  await expect.poll(() => top(page)).toBeLessThan(was - 60);
  await touchSwipe(page, { x: 8, y: 400, dx: 240, dy: 10, steps: 10, stepMs: 16 });
  await expect(page).toHaveURL(/#\/plans$/);
});

test('a quick upward flick on the left edge presses nothing; a tap there does @matrix', async ({ page }) => {
  await openPlan(page);
  await probe(page);
  const button = page.getByRole('button', { name: 'Edge probe' });
  await touchSwipe(page, { x: 8, y: 450, dx: 0, dy: -150, steps: 5, stepMs: 8 });
  await touchSwipe(page, { x: 8, y: 450, dx: 0, dy: -30, steps: 3, stepMs: 8 });
  await expect(button).not.toHaveAttribute('data-pressed', 'yes');
  await page.touchscreen.tap(8, 450);
  await expect(button).toHaveAttribute('data-pressed', 'yes');
});
