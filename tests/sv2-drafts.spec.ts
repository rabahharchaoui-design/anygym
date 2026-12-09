// PLAN SV2: drafts never lose or resurrect values. After logging and reloading, a logged set is
// shown once (its draft used up by what was saved) and a pending row keeps what was typed.
import { expect, test } from './fixtures';
import { checkCurrent, dbAll, exerciseView, fillReps, pickExercises } from './workout-helpers';

async function squatWithBar(page: Parameters<typeof exerciseView>[0]) {
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
  const view = await exerciseView(page, 'barbell-back-squat');
  await view.getByTestId('weight-cell').first().tap();
  const picker = page.getByRole('dialog', { name: 'Pick the weight' });
  await picker.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await picker.getByRole('button', { name: 'Done' }).tap();
  return view;
}

test('a pending row survives a reload after another row is logged', async ({ page }) => {
  let view = await squatWithBar(page);
  const rows = view.getByTestId('set-todo');
  await fillReps(view, rows.nth(1), 6);
  await checkCurrent(view).tap();
  await expect(view.getByTestId('set-row')).toHaveCount(1);
  await page.reload();
  view = await exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-row')).toHaveCount(1);
  await expect(view.getByTestId('set-todo').first().getByTestId('reps-cell')).toHaveText('6');
});

test('logged sets come back once after two reloads, never again as pending rows', async ({ page }) => {
  let view = await squatWithBar(page);
  await fillReps(view, view.getByTestId('set-todo').first(), 8);
  await checkCurrent(view).tap();
  await expect(view.getByTestId('set-row')).toHaveCount(1);
  await fillReps(view, view.getByTestId('set-todo').first(), 7);
  await checkCurrent(view).tap();
  await expect(view.getByTestId('set-row')).toHaveCount(2);
  const todo = await view.getByTestId('set-todo').count();
  for (let i = 0; i < 2; i++) {
    await page.reload();
    view = await exerciseView(page, 'barbell-back-squat');
    await expect(view.getByTestId('set-row')).toHaveCount(2);
    await expect(view.getByTestId('set-todo')).toHaveCount(todo);
  }
  const sets = await dbAll<{ reps?: number; order: number }>(page, 'sets');
  expect(sets.sort((a, b) => a.order - b.order).map((s) => s.reps)).toEqual([8, 7]);
});
