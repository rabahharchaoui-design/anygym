import { expect, test } from './fixtures';
import { dbAll } from './workout-helpers';

type Gym = { id: string; isActive: boolean; unit: string; equipment: string[]; dumbbellRange: { min: number; max: number; step: number } | null };
const gymOf = async (page: Parameters<typeof dbAll>[0], id: string) => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === id)!;

// Weights audit 5 (bughunt-1128-1459-weights #5, taken by PLAN G1): a pound rack remembered on the
// equipment screen came back as kilograms after the unit changed in another tab. Was Codex's
// expected fail tests/codex-tfa-dumbbell-unit.spec.ts (never merged); now a normal test.
test('a pound dumbbell rack is never brought back as kilograms after another tab changes units @matrix', async ({ page, context }) => {
  await page.goto('./');
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  const active = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  expect(active.unit).toBe('lb');
  await page.getByTestId(`gyms-row-${active.id}`).tap();
  await page.getByTestId('edit-equipment').tap();
  const dumbbells = page.getByTestId('equip-dumbbells');
  if ((await dumbbells.getAttribute('aria-pressed')) !== 'true') await dumbbells.tap();
  await page.getByTestId('range-min').fill('5');
  await page.getByTestId('range-max').fill('50');
  await page.getByTestId('range-step').fill('5');
  await expect.poll(async () => (await gymOf(page, active.id)).dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, active.id)).dumbbellRange).toBeNull();

  const other = await context.newPage();
  await other.goto('./#/settings');
  await other.getByTestId('settings-units').getByRole('radio', { name: 'kg' }).tap();
  await expect.poll(async () => (await gymOf(page, active.id)).unit).toBe('kg');
  await other.close();

  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, active.id)).equipment).toContain('dumbbells');
  // Dumbbells are on again with no rack: asked again in kg, nothing guessed.
  expect((await gymOf(page, active.id)).dumbbellRange).toBeNull();
  await expect(page.getByTestId('dumbbell-range')).toContainText('in kg');
  await expect(page.getByTestId('range-max')).toHaveValue('');

  // In the same unit the rack typed here still comes back (the convenience stays).
  await page.getByTestId('range-min').fill('2');
  await page.getByTestId('range-max').fill('24');
  await page.getByTestId('range-step').fill('2');
  await expect.poll(async () => (await gymOf(page, active.id)).dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, active.id)).dumbbellRange).toBeNull();
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, active.id)).dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
});
