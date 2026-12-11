import { expect, test, type Page } from './fixtures';
import { meterMinutes, openBuilder, pickMinutes } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { mouseFlick } from './helpers/touch';

async function edgeBack(page: Page) {
  await expect(page.getByTestId('edge-swipe')).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await mouseFlick(page, 10, 400, 260, 0, 8);
}

for (const method of ['button', 'edge swipe'] as const) {
  // SPEC 23.1: both Back controls reverse a push. audit-audit-theme-navigation-and-back-20261210.md finding 1.
  test(`${method} removes the Gyms entry from browser history${method === 'button' ? ' @matrix' : ''}`, async ({ page }) => {
    test.fail();
    await pastIntake(page);
    await page.getByTestId('tab-you').tap();
    await page.getByTestId('settings-gyms').tap();
    await expect(page.getByTestId('gyms-list')).toBeVisible();
    if (method === 'button') await page.getByRole('link', { name: 'Back to You' }).tap();
    else await edgeBack(page);
    await expect(page.getByRole('heading', { name: 'You', exact: true, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/#\/$/);
  });
}

// SPEC 20.3 and 23.1: Back from the builder deck returns to duration, retaining the selection.
// audit-audit-theme-navigation-and-back-20261210.md finding 2.
// PLAN Q4: fixed (ui/backStep.ts): the edge swipe back runs the builder's own Back step.
test('edge Back from the Quick builder keeps the selected exercise @matrix', async ({ page }) => {
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 30);
  await page.getByTestId('builder-add').tap();
  await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
  const minutes = await meterMinutes(page);
  await edgeBack(page);
  await expect(page.getByTestId('builder-time')).toBeVisible();
  await pickMinutes(page, 30);
  await expect.poll(() => meterMinutes(page)).toBe(minutes);
});
