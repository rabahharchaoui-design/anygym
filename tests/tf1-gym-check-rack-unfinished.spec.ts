import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, exerciseView, quickWith } from './workout-helpers';

// TF1 B: clearing the dumbbell rack in the gym check on switch clears the saved rack (as Settings
// does): Looks right waits for a rack or No dumbbells, the old rack never comes back by itself, and
// the workout never offers its weights.

type Gym = { id: string; name: string; isActive: boolean; unit: string; equipment: string[]; dumbbellRange: { min: number; max: number; step: number } | null; equipmentCheckedAt?: number; [key: string]: unknown };
const gymOf = async (page: Page, id: string) => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === id)!;

async function openCheck(page: Page) {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const original = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const hotel: Gym = {
    ...original,
    id: 'tf1-rack-hotel',
    name: 'Rack Hotel',
    isActive: false,
    unit: 'lb',
    equipment: [...new Set([...original.equipment, 'dumbbells'])],
    dumbbellRange: { min: 5, max: 50, step: 5 },
  };
  delete hotel.equipmentCheckedAt;
  await dbPut(page, { gyms: [hotel] });
  await page.reload();
  await page.getByTestId('gym-pill').first().tap();
  await page.getByTestId('gym-tf1-rack-hotel').tap();
  const check = page.getByTestId('gym-check');
  await expect(check).toBeVisible();
  await expect(check.getByTestId('range-max')).toHaveValue('50');
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  return { check, hotel };
}

test('clearing the heaviest disables Looks right and clears the saved rack; a new rack enables it', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  await check.getByTestId('range-max').fill('');
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();
  await expect.poll(async () => (await gymOf(page, hotel.id)).dumbbellRange).toBeNull();

  // Dumbbells off and on again: the cleared rack is not brought back.
  const dumbbells = check.getByTestId('equip-dumbbells');
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, hotel.id)).equipment).not.toContain('dumbbells');
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, hotel.id)).equipment).toContain('dumbbells');
  expect((await gymOf(page, hotel.id)).dumbbellRange).toBeNull();
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();

  await check.getByTestId('range-min').fill('10');
  await check.getByTestId('range-max').fill('40');
  await check.getByTestId('range-step').fill('10');
  await expect.poll(async () => (await gymOf(page, hotel.id)).dumbbellRange).toEqual({ min: 10, max: 40, step: 10 });
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Rack Hotel');
});

test('an incomplete rack typed in the check is never used by the workout', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  await check.getByTestId('range-step').fill('');
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();
  await expect.poll(async () => (await gymOf(page, hotel.id)).dumbbellRange).toBeNull();
  await page.getByTestId('gym-check-later').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Rack Hotel');

  await quickWith(page, [['dumbbell bench', 'Dumbbell Bench Press']]);
  await exerciseView(page, 'dumbbell-bench-press').getByTestId('weight-cell').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(sheet.getByText('No dumbbells set for this gym')).toBeVisible();
  await expect(sheet.getByRole('button', { name: '50 lb', exact: true })).toHaveCount(0);
});
