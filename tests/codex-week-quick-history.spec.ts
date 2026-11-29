import { expect, test } from './fixtures';
import { bar185, seedFinished } from './workout-helpers';

test('Quick History names logged muscles and opens the workout; empty History has a way back @matrix', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('./#/history');
  await expect(page.getByRole('heading', { name: 'No workouts yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Start workout' }).tap();
  await expect(page).toHaveURL(/#\/$/);

  await seedFinished(page, {
    'barbell-bent-over-row': [{ reps: 10, load: bar185 }, { reps: 10, load: bar185 }],
    'dumbbell-lateral-raise': [{ reps: 10, load: { kind: 'dumbbell_each', unit: 'lb', total: 20 } }],
  });
  await page.goto('./#/history');
  await page.reload();
  const row = page.getByTestId('history-row').first();
  await expect(row).toContainText('Quick · Back + Shoulders');
  await expect(row).toContainText('3 sets');
  await row.tap();
  await expect(page.getByRole('heading', { name: 'Quick · Back + Shoulders' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to History' }).tap();
  await expect(page.getByTestId('history-row').first()).toContainText('Quick · Back + Shoulders');
});
