// GOLDEN 1: a brand new phone. The intake, Today, then the first workout with a first set logged.
import { expect, test, type Locator } from '../fixtures';
import { checkCurrent, dbAll, exerciseView, loggedRows } from '../workout-helpers';
import { classicPlanIntake } from '../helpers/freshIntake';

test.describe.configure({ retries: 0 });
test.use({ intake: 'fresh' });

test('golden: fresh intake to Today, then the first workout and its first set', async ({ page }) => {
  const tap = (control: Locator) => control.tap();
  await classicPlanIntake(page);

  // Today, with the plan's first day waiting and nothing started yet.
  await expect(page).toHaveURL(/#\/$/);
  expect(await dbAll(page, 'sessions')).toEqual([]);
  await expect(page.getByTestId('day-card-title')).toContainText('Next up');
  await expect(page.getByTestId('week-label')).toContainText('rotation');
  await tap(page.getByRole('region', { name: "Today's plan day" }).getByRole('button', { name: 'Start', exact: true }));
  await expect(page.getByTestId('workout-title')).toBeVisible();

  // The first workout: open the squat, log a set.
  await tap(page.getByTestId('row-barbell-back-squat'));
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo')).toHaveCount(4);
  await tap(view.getByTestId('weight-cell').first());
  const picker = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
  await tap(picker.getByRole('button', { name: 'Add 25 lb plate to each side', exact: true }));
  await expect(picker.getByTestId('plate-total')).toHaveText('95lb');
  await tap(picker.getByRole('button', { name: 'Done', exact: true }));
  await tap(checkCurrent(view));
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  const sets = await dbAll<{ exerciseId: string; reps: number; load: { total: number } }>(page, 'sets');
  expect(sets).toHaveLength(1);
  expect(sets[0]).toMatchObject({ exerciseId: 'barbell-back-squat', reps: 8, load: { total: 95 } });
  expect(await dbAll(page, 'sessions')).toHaveLength(1);
});
