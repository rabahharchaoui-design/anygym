import { test, expect } from './fixtures';
import { meterMinutes, openBuilder, pickMinutes, settled } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-commits-20261205-6.md finding 2; SPEC 20.3: the builder fits the chosen time.
test('shortening the time cannot silently start an over-budget selection @matrix', async ({ page }) => {
  await pastIntake(page);
  await openBuilder(page, 45);
  await pickMinutes(page, 45);
  for (let i = 0; i < 10 && await meterMinutes(page) <= 17; i++) {
    await settled(page);
    await page.getByTestId('builder-add').tap();
  }
  expect(await meterMinutes(page)).toBeGreaterThan(17);
  await page.getByRole('button', { name: 'Back to how long' }).tap();
  await page.getByTestId('min-15').tap();
  await expect(page.getByTestId('builder-deck')).toBeVisible();
  const start = page.getByTestId('builder-start');
  if (await start.isVisible() && await start.isEnabled()) await start.tap();
  // The user has not agreed to remove any choices or to exceed the new budget.
  const sessions = await dbAll<{ endedAt?: number }>(page, 'sessions');
  expect(sessions.filter((s) => s.endedAt === undefined), 'do not start the over-budget selection without resolving it').toHaveLength(0);
  // TF1: the person sees why and chooses: Start and Search wait, Undo brings it back within the time.
  const startButton = start.getByRole('button', { name: 'Start workout' });
  await expect(startButton).toBeDisabled();
  await expect(page.getByTestId('builder-search')).toBeDisabled();
  await expect(page.getByTestId('builder-over')).toHaveText(/^About \d+ min over your 15\. Undo picks or go back for more time\.$/);
  // Review a: VoiceOver reads the reason with the grey Start and Search, not just "dimmed".
  const why = /^About \d+ min over your 15\. Undo picks or go back for more time\.$/;
  await expect(startButton).toHaveAccessibleDescription(why);
  await expect(page.getByTestId('builder-search')).toHaveAccessibleDescription(why);
  // Review b: Undo, the way out, meets the app's 48 pt floor.
  expect((await page.getByTestId('builder-undo').boundingBox())!.height).toBeGreaterThanOrEqual(48);
  for (let i = 0; i < 10 && await startButton.isDisabled(); i++) await page.getByTestId('builder-undo').tap();
  await expect(startButton).toBeEnabled();
  await expect(page.getByTestId('builder-over')).toHaveCount(0);
  await expect(page.getByTestId('builder-search')).toBeEnabled();
  await expect(startButton).toHaveAccessibleDescription('');
  expect(await meterMinutes(page)).toBeLessThanOrEqual(17);
});
