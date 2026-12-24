import { expect, test } from './fixtures';
import { dbAll } from './workout-helpers';

// TF1 carry-over 3: on About you, switching the height unit after spinning the wheels keeps what
// the person entered: converted for display, exactly the same when switched back, no drift.
test.use({ intake: 'fresh' });

test('height unit flips keep the entry exactly, even at the top of the wheels @matrix', async ({ page }) => {
  await page.goto('./');
  // The app's own first draft is written before ours (as intake-3.3 does), so the reload resumes ours.
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'about', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, place: 'full', equipmentFor: 'full', days: 5 },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'about');
  const feet = page.getByTestId('wheel-ft');
  const inches = page.getByTestId('wheel-in');
  await feet.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await inches.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
  await expect(feet).toHaveAttribute('aria-valuenow', '7');
  await expect(inches).toHaveAttribute('aria-valuenow', '11');
  const unit = page.getByTestId('height-unit');
  for (let i = 0; i < 3; i++) {
    await unit.getByRole('radio', { name: 'Centimeters' }).tap();
    await expect(page.getByTestId('wheel-cm')).toHaveAttribute('aria-valuenow', '241');
    await unit.getByRole('radio', { name: 'Feet and inches' }).tap();
    await expect(feet).toHaveAttribute('aria-valuenow', '7');
    await expect(inches).toHaveAttribute('aria-valuenow', '11');
  }
  await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await expect.poll(async () => (await dbAll<{ intake?: { height?: unknown } }>(page, 'profile'))[0]?.intake?.height).toEqual({ unit: 'in', ft: 7, in: 11 });
});

test('a height spun in centimeters comes back to the same centimeters @matrix', async ({ page }) => {
  await page.goto('./');
  // The app's own first draft is written before ours (as intake-3.3 does), so the reload resumes ours.
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'about', answers: { goal: 'muscle', units: { weight: 'kg', distance: 'km', measure: 'cm', body: 'male' }, place: 'full', equipmentFor: 'full', days: 5 },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'about');
  const cm = page.getByTestId('wheel-cm');
  await cm.focus();
  await page.keyboard.press('ArrowDown');
  await expect(cm).toHaveAttribute('aria-valuenow', '171');
  const unit = page.getByTestId('height-unit');
  for (let i = 0; i < 3; i++) {
    await unit.getByRole('radio', { name: 'Feet and inches' }).tap();
    await expect(page.getByTestId('wheel-ft')).toHaveAttribute('aria-valuenow', '5');
    await expect(page.getByTestId('wheel-in')).toHaveAttribute('aria-valuenow', '7');
    await unit.getByRole('radio', { name: 'Centimeters' }).tap();
    await expect(cm).toHaveAttribute('aria-valuenow', '171');
  }
});
