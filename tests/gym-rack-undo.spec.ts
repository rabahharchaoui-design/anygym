import { expect, test } from './fixtures';
import { dbAll, pastIntake } from './helpers/quick';

// Open bug Dec 11: clearing the heaviest dumbbell clears the saved rack (TF1-quicksettings) with the
// one Undo toast, as a units change has; Undo puts back exactly that rack and its fields.
type G = { id: string; isActive: boolean; dumbbellRange: unknown };
const rackOf = async (page: import('./fixtures').Page, id: string) => (await dbAll<G>(page, 'gyms')).find((g) => g.id === id)!.dumbbellRange;

test('clearing the heaviest dumbbell offers Undo, which puts the rack back', async ({ page }) => {
  await pastIntake(page, ['dumbbells', 'adjustable_bench']);
  const gym = (await dbAll<G>(page, 'gyms')).find((g) => g.isActive)!;
  await page.goto(`./#/settings/gyms/${gym.id}/equipment`);
  const max = page.getByTestId('range-max');
  await expect(max).toHaveValue('50');
  await max.fill('');
  await expect.poll(() => rackOf(page, gym.id)).toBeNull();
  const toast = page.getByRole('status').filter({ hasText: 'Dumbbell rack cleared' });
  await expect(toast).toBeVisible();
  await page.waitForTimeout(600);
  await toast.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect.poll(() => rackOf(page, gym.id)).toEqual({ min: 5, max: 50, step: 5 });
  await expect(page.getByTestId('range-max')).toHaveValue('50');
  await page.reload();
  await expect(page.getByTestId('range-max')).toHaveValue('50');
});

test('a new heaviest typed after the clear closes the Undo and is the rack kept', async ({ page }) => {
  await pastIntake(page, ['dumbbells', 'adjustable_bench']);
  const gym = (await dbAll<G>(page, 'gyms')).find((g) => g.isActive)!;
  await page.goto(`./#/settings/gyms/${gym.id}/equipment`);
  const max = page.getByTestId('range-max');
  await expect(max).toHaveValue('50');
  await max.fill('');
  await expect(page.getByRole('status').filter({ hasText: 'Dumbbell rack cleared' })).toBeVisible();
  await max.fill('60');
  await expect.poll(() => rackOf(page, gym.id)).toEqual({ min: 5, max: 60, step: 5 });
  await expect(page.getByRole('status').filter({ hasText: 'Dumbbell rack cleared' })).toHaveCount(0);
});
