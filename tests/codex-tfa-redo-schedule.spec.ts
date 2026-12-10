import { expect, test } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// SPEC 14: Settings opens the requested question without changing other saved answers.
// audit-audit-theme-intake-and-onboarding-20261129, finding 2.
test('Schedule does not resume a full questionnaire redo left on its reveal', async ({ page }) => {
  await page.goto('./#/settings');
  const current = { goal: 'strength', days: 3, scheduleStyle: 'flexible', place: 'full' };
  const old = { ...current, goal: 'muscle' };
  await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: current }] });
  // A full redo was left at its reveal; the saved profile has since changed.
  await page.evaluate((answers) => localStorage.setItem('anygym.intakeRedoDraft', JSON.stringify({ step: 'reveal', answers })), old);
  await page.reload();
  await expect(page.getByTestId('redo-schedule')).toBeVisible();
  await page.getByTestId('redo-schedule').tap();
  await expect.soft(page.getByTestId('intake')).toHaveAttribute('data-step', 'weekdays');
  await expect.poll(async () => (await dbAll<{ intake?: { goal?: string } }>(page, 'profile'))[0]?.intake?.goal).toBe('strength');
});

