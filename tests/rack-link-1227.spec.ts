// A picker at a gym with no rack: "Set them in Settings" opens that gym's equipment at the rack (not You),
// and Back comes back to the exercise, once: the next Back is the workout's list, with no dead press.
import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, quickWith, watchErrors } from './workout-helpers';

type Gym = { id: string; isActive: boolean; dumbbellRange: unknown; equipment: string[] };
const ID = 'dumbbell-bench-press';

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));

const picker = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight' });
async function openPicker(page: Page) {
  await page.getByTestId(`exercise-${ID}`).getByTestId('weight-cell').first().tap();
  await expect(picker(page)).toHaveAttribute('data-state', 'open');
}

/** A workout open on the dumbbell exercise (from its list), its picker up, at a gym whose rack was never given. */
async function pickerWithNoRack(page: Page): Promise<Gym> {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { gyms: [{ ...gym, dumbbellRange: null }] });
  await page.reload();
  await quickWith(page, [['dumbbell bench', 'Dumbbell Bench Press'], ['goblet', 'Kettlebell Goblet Squat']]);
  await page.getByTestId(`row-${ID}`).tap();
  await openPicker(page);
  return gym;
}

test('opens the gym’s equipment at the rack; the rack typed there is in the picker on return', async ({ page }) => {
  const errors = watchErrors(page);
  const gym = await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page).toHaveURL(new RegExp(`#/settings/gyms/${gym.id}/equipment$`));
  await expect(page.getByTestId('range-min')).toBeInViewport();
  await expect(page.getByTestId('range-min')).toBeFocused();
  for (const [field, value] of [['min', '5'], ['max', '50'], ['step', '5']] as const) await page.getByTestId(`range-${field}`).fill(value);
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });

  await page.getByRole('link', { name: 'Back to workout' }).tap();
  await expect(page).toHaveURL(exercise);
  await expect(picker(page)).toHaveCount(0);
  await openPicker(page);
  await expect(picker(page).getByRole('option')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('the phone’s own Back returns to the exercise, and one more leaves it', async ({ page }) => {
  await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(exercise);
  await expect(page.getByTestId(`exercise-${ID}`)).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId(`row-${ID}`)).toBeVisible();
});

test('after a reload on the equipment, Back still goes to the exercise', async ({ page }) => {
  await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: 'Back to workout' }).tap();
  await expect(page).toHaveURL(exercise);
  await expect(page.getByTestId(`exercise-${ID}`)).toBeVisible();
});
