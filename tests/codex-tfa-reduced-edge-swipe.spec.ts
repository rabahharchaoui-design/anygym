import { expect, test, type Page } from './fixtures';
import { touchSwipe } from './helpers/touchSwipe';
import { navIdle } from './workout-helpers';

// SPEC 13.2, 23.1 and 23.3: the edge swipe still goes back, but Reduce Motion replaces movement with a fade.
// audit-audit-theme-reduce-motion-20261201.md finding 1: both screens moved during the drag.

async function openPlan(page: Page) {
  await page.goto('./#/plans');
  await page.getByTestId('plan-five-day-split').tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Classic 5 Day Split' })).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await navIdle(page);
}

/** Notes every place the two screens are drawn at while the finger moves (each frame and each move). */
const watchPlaces = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __places: string[]; __under: boolean };
    w.__places = [];
    w.__under = false;
    const main = document.querySelector('main')!;
    const look = () => {
      if (!main.isConnected) return;
      const under = document.querySelector('[data-testid="edge-swipe"]')?.previousElementSibling;
      const shown = under?.getAttribute('aria-hidden') === 'true';
      if (shown) w.__under = true;
      for (const el of shown ? [main, under!] : [main]) {
        const t = getComputedStyle(el).transform;
        if (t !== 'none' && !w.__places.includes(t)) w.__places.push(t);
      }
      requestAnimationFrame(look);
    };
    look();
    window.addEventListener('pointermove', look);
  });
const places = (page: Page) => page.evaluate(() => (window as unknown as { __places: string[] }).__places);

test('reduced-motion edge swipe keeps both screens still, and still goes back @matrix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPlan(page);
  await watchPlaces(page);
  await touchSwipe(page, { x: 6, y: 400, dx: 240, dy: 0, steps: 12, stepMs: 30 });
  await expect(page).toHaveURL(/#\/plans$/);
  await expect(page.locator('main')).toHaveCount(1);
  expect(await places(page)).toEqual([]);
  // The swipe did draw the screen underneath: the watch above looked at something.
  expect(await page.evaluate(() => (window as unknown as { __under: boolean }).__under)).toBe(true);
  await expect(page.locator('main')).toHaveCSS('opacity', '1');
});

test('Reduce Motion switched on with the app open: the next edge swipe moves nothing @matrix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openPlan(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchPlaces(page);
  // Slow and short: cancelled, so the screen is still here, whole and opaque.
  await touchSwipe(page, { x: 6, y: 400, dx: 60, dy: 0, steps: 10, stepMs: 60 });
  await expect(page.locator('main')).toHaveCSS('opacity', '1');
  await expect(page).toHaveURL(/#\/plans\/five-day-split$/);
  expect(await places(page)).toEqual([]);
});
