import { test, expect } from './fixtures';
import { pastIntake, waitForTargets } from './helpers/quick';
import { bar185, seedFinished } from './workout-helpers';

const sets = Array.from({ length: 3 }, () => ({ reps: 8, load: bar185 }));

test('deadlift does not mark Legs trained in Quick @matrix', async ({ page }) => {
  await pastIntake(page);
  await seedFinished(page, { deadlift: sets }, 0.01);
  await page.goto('./#/quick');
  await waitForTargets(page);
  await expect(page.getByTestId('target-back')).toContainText('Trained today');
  await expect(page.getByTestId('target-legs')).not.toContainText('Trained today');
});

test('Romanian deadlift shows its primary in Quick, History and Worked lately @matrix', async ({ page }) => {
  await pastIntake(page);
  await seedFinished(page, { 'romanian-deadlift': sets }, 0.01);
  await page.reload();
  const names = page.getByTestId('fresh-names');
  await expect(names).toContainText(/hamstrings/i);
  await expect(names).not.toContainText(/glutes|lower back/i);
  await page.goto('./#/history');
  await expect(page.getByTestId('history-row').first()).toContainText('Quick · Legs');
  await expect(page.getByTestId('history-row').first()).not.toContainText('Back');
  await page.goto('./#/quick');
  await waitForTargets(page);
  await expect(page.getByTestId('target-legs')).toContainText('Trained today');
  for (const id of ['back', 'pull']) await expect(page.getByTestId(`target-${id}`)).not.toContainText('Trained today');
});
