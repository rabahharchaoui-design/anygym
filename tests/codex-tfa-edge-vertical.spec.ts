import { expect, test } from './fixtures';
import { mouseFlick } from './helpers/touch';

// SPEC 13.4 requires long content to scroll; SPEC 23.1 reserves an edge swipe for Back.
// audit-audit-theme-touch-targets-and-gestures-20261129.md finding 1.
test('a vertical edge gesture does not activate the button at its release point @matrix', async ({ page }) => {
  test.fail();
  await page.goto('./#/settings/gyms');
  const strip = page.getByTestId('edge-swipe');
  await expect(strip).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  // Use the same under-strip probe as edge.spec.ts, so the release point is unambiguous.
  await strip.evaluate((el) => {
    const button = document.createElement('button');
    button.textContent = 'Edge release probe';
    button.style.cssText = 'position:absolute;left:0;top:330px;width:40px;height:40px;z-index:1';
    button.addEventListener('click', () => button.setAttribute('data-activated', 'yes'));
    el.parentElement!.insertBefore(button, el);
  });
  const box = (await strip.boundingBox())!;
  const x = box.x + 10;
  const endY = box.y + 350;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.getAttribute('data-testid'), [x, endY])).toBe('edge-swipe');
  await mouseFlick(page, x, endY + 150, 0, -150, 5);
  await expect(page.getByRole('button', { name: 'Edge release probe' })).not.toHaveAttribute('data-activated', 'yes');
});

// SPEC 13.4: long content scrolls inside the screen, including at the left edge.
// audit-audit-theme-touch-targets-and-gestures-20261129.md finding 1.
test('the edge permits native vertical touch panning @matrix', async ({ page }) => {
  test.fail();
  await page.goto('./#/settings/gyms');
  const strip = page.getByTestId('edge-swipe');
  await expect(strip).toBeVisible();
  const action = await strip.evaluate((el) => getComputedStyle(el).touchAction);
  expect(['auto', 'pan-y', 'pan-y pinch-zoom', 'manipulation']).toContain(action);
});
