import { test, expect } from './fixtures';
import { bar185, seedFinished } from './workout-helpers';

// R1: the recent-work map also names muscles in visible words. The fixture's automatic
// error trap fails each test on console errors, uncaught exceptions and rejections.
test.use({ viewport: { width: 393, height: 852 } });

test('Worked lately names a logged muscle and its age on Today @matrix', async ({ page }) => {
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 8, load: bar185 }] }, 0.125);
  await page.reload();

  const card = page.getByTestId('fresh-muscles');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('fresh-names')).toContainText(/Under 24 h:.*quads/i);
  await expect(card.locator('[data-region="quadriceps"][data-band="day"]').first()).toBeAttached();
  await expect(card.getByRole('img')).toHaveAttribute('aria-label', /Under 24 h:.*quads/i);
  await expect(card.getByTestId('fresh-unmapped')).toHaveCount(0);
});

test('Worked lately names a known muscle with no map shape without guessing @matrix', async ({ page }) => {
  await page.goto('./');
  await seedFinished(page, { Internal_Rotation_with_Band: [{ reps: 10, load: { kind: 'bodyweight' } }] }, 0.125);
  await page.reload();

  const card = page.getByTestId('fresh-muscles');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('fresh-unmapped')).toHaveText('Not on the map: rotator cuff');
  await expect(card.getByTestId('fresh-names')).toHaveCount(0);
  await expect(card.locator('[data-band]')).toHaveCount(0);
  await expect(card).not.toContainText('muscles not confirmed');
});
