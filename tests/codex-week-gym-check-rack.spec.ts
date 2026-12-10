import { expect, test } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

type Gym = { id: string; name: string; isActive: boolean; unit: string; equipment: string[]; dumbbellRange: { min: number; max: number; step: number } | null; equipmentCheckedAt?: number; [key: string]: unknown };
const gym = async (page: Parameters<typeof dbAll>[0], id: string) => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === id)!;

// The shared fixture fails on console errors and uncaught exceptions.
test('gym check remembers a rack in its unit, but asks again after the unit changes @matrix', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const original = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const hotel = { ...original, id: 'week-rack-hotel', name: 'Rack Hotel', isActive: false, unit: 'lb', dumbbellRange: null, equipment: original.equipment.filter((e) => e !== 'dumbbells') };
  delete hotel.equipmentCheckedAt;
  await dbPut(page, { gyms: [hotel] });
  await page.reload();
  await page.getByTestId('gym-pill').first().tap();
  await page.getByTestId('gym-week-rack-hotel').tap();
  const check = page.getByTestId('gym-check');
  await expect(check).toBeVisible();
  const dumbbells = check.getByTestId('equip-dumbbells');
  await dumbbells.tap();
  await check.getByTestId('range-min').fill('5');
  await check.getByTestId('range-max').fill('50');
  await check.getByTestId('range-step').fill('5');
  await expect.poll(async () => (await gym(page, hotel.id)).dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });
  await dumbbells.tap();
  await expect.poll(async () => (await gym(page, hotel.id)).dumbbellRange).toBeNull();
  await dumbbells.tap();
  await expect.poll(async () => (await gym(page, hotel.id)).dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });

  await dumbbells.tap();
  await expect.poll(async () => (await gym(page, hotel.id)).dumbbellRange).toBeNull();
  const other = await context.newPage();
  await other.goto('./');
  await other.getByTestId('gym-pill').first().tap();
  await other.getByTestId('gym-week-rack-hotel').tap();
  await other.getByTestId('gym-check-later').tap();
  await other.getByTestId('tab-you').tap();
  await other.getByTestId('settings-units').getByRole('radio', { name: 'kg' }).tap();
  await expect.poll(async () => (await gym(page, hotel.id)).unit).toBe('kg');
  await other.close();
  await dumbbells.tap();
  await expect.poll(async () => (await gym(page, hotel.id)).equipment).toContain('dumbbells');
  await expect(check.getByTestId('dumbbell-range')).toContainText('in kg');
  await expect(check.getByTestId('range-max')).toHaveValue('');
  expect((await gym(page, hotel.id)).dumbbellRange).toBeNull();
  await check.getByTestId('range-min').fill('2');
  await check.getByTestId('range-max').fill('24');
  await check.getByTestId('range-step').fill('2');
  await expect.poll(async () => (await gym(page, hotel.id)).dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Rack Hotel');
  expect((await gym(page, hotel.id)).equipmentCheckedAt).toEqual(expect.any(Number));
});
