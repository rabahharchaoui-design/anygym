import { test, expect } from './fixtures';
import { meterMinutes, openBuilder, pickMinutes, settled } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-commits-20261205-6.md finding 2; SPEC 20.3: the builder fits the chosen time.
test('shortening the time cannot silently start an over-budget selection @matrix', async ({ page }) => {
  test.fail();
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
});
