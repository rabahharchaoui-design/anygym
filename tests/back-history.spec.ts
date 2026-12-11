import { expect, test } from './fixtures';
import { pastIntake } from './helpers/quick';
import { expectBackIsOneStep, TODAY } from './helpers/back';

// Open bug (Dec 11, SPEC 23.1): every "Back to X" link reverses the push that opened its screen, and
// opens X (a push) only when X is not the entry below (a deep link or a reload).

test('Back to You from Badges is one history step', async ({ page }) => {
  await pastIntake(page);
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-badges').tap();
  await expectBackIsOneStep(page, 'Back to You', /#\/settings$/, TODAY);
});

test('Back to Gyms from a gym and Back to the gym from its equipment are one step each', async ({ page }) => {
  await pastIntake(page);
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  await page.locator('[data-testid^="gyms-row-"]').first().tap();
  await expect(page).toHaveURL(/#\/settings\/gyms\/[^/]+$/);
  const gym = page.url();
  await page.getByTestId('edit-equipment').tap();
  await expect(page).toHaveURL(/\/equipment$/);
  await expectBackIsOneStep(page, 'Back to the gym', new RegExp(`${gym.split('#')[1]!.replace(/[/]/g, '\\/')}$`), /#\/settings\/gyms$/);
  await page.locator('[data-testid^="gyms-row-"]').first().tap();
  await expectBackIsOneStep(page, 'Back to Gyms', /#\/settings\/gyms$/, /#\/settings$/);
});

test('a deep link to Gyms: Back to You opens You', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/settings/gyms');
  await page.reload();
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  await page.getByRole('link', { name: 'Back to You' }).tap();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.getByRole('heading', { name: 'You', exact: true, level: 1 })).toBeVisible();
});
