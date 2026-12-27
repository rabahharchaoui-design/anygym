// A rack the old lb / kg switch replaced with the app's preset while the gym stayed confirmed: Today asks
// "Check what <gym> has" once, only when a workout logged since the confirmation proves the switch.
import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, seedFinished, watchErrors } from './workout-helpers';

type Gym = { id: string; isActive: boolean; equipmentCheckedAt?: number; [key: string]: unknown };
const DAY = 86_400_000;

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));

const row = (page: Page) => page.getByTestId('gym-check-row');
const answered = (page: Page) => page.evaluate(() => localStorage.getItem('anygym.oldUnitSwitch'));

/** The lb preset, confirmed 10 days ago, and a workout 2 days ago in `unit`. Returns the stored gym. */
async function confirmedPreset(page: Page, unit: 'lb' | 'kg'): Promise<Gym> {
  await page.goto('./');
  await expect(row(page)).toBeVisible();
  const gym = { ...(await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!, equipmentCheckedAt: Date.now() - 10 * DAY };
  await dbPut(page, { gyms: [gym] });
  await seedFinished(page, { 'dumbbell-bench-press': [{ reps: 10, load: { kind: 'dumbbell_each', unit, total: 40 } }] });
  await page.reload();
  await expect.poll(() => answered(page)).not.toBeNull();
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  return gym;
}

test('asks once: Not now ends it for good, and nothing on the gym changes', async ({ page }) => {
  const errors = watchErrors(page);
  const gym = await confirmedPreset(page, 'kg');
  await row(page).tap();
  await expect(page.getByTestId('gym-check').getByTestId('range-max')).toHaveValue('100');
  await page.getByTestId('gym-check-later').tap();
  await expect(row(page)).toHaveCount(0);
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)).toEqual(gym);
  // Not only for today: the day of "Not now" is forgotten here.
  await page.evaluate(() => localStorage.removeItem('anygym.gymCheckLater'));
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await expect(row(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Looks right confirms it again and it is not asked any more', async ({ page }) => {
  const gym = await confirmedPreset(page, 'kg');
  await row(page).tap();
  await page.getByTestId('gym-check-ok').tap();
  await expect(row(page)).toHaveCount(0);
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.equipmentCheckedAt).toBeGreaterThan(gym.equipmentCheckedAt!);
  await expect.poll(async () => JSON.parse((await answered(page))!)[gym.id].ask).toBe(false);
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await expect(row(page)).toHaveCount(0);
});

test('declined, then units switched and back: still confirmed, and never asked again', async ({ page }) => {
  const gym = await confirmedPreset(page, 'kg');
  await row(page).tap();
  await page.getByTestId('gym-check-later').tap();
  await expect(row(page)).toHaveCount(0);
  await page.goto('./#/settings');
  for (const unit of ['kg', 'lb']) {
    await page.getByTestId('settings-units').getByRole('radio', { name: unit, exact: true }).tap();
    await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.unit).toBe(unit);
  }
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.equipmentCheckedAt).toBe(gym.equipmentCheckedAt);
  // Another day: "Not now" is only for its own day.
  await page.evaluate(() => localStorage.removeItem('anygym.gymCheckLater'));
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await expect(row(page)).toHaveCount(0);
});

test('units switched again before it was seen: still asked once that unit is back', async ({ page }) => {
  await page.goto('./');
  await expect(row(page)).toBeVisible();
  const gym = { ...(await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!, equipmentCheckedAt: Date.now() - 10 * DAY };
  await dbPut(page, { gyms: [gym] });
  await seedFinished(page, { 'dumbbell-bench-press': [{ reps: 10, load: { kind: 'dumbbell_each', unit: 'kg', total: 40 } }] });
  await page.goto('./#/settings');
  await page.reload();
  for (const unit of ['kg', 'lb']) {
    await page.getByTestId('settings-units').getByRole('radio', { name: unit, exact: true }).tap();
    await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.unit).toBe(unit);
  }
  await page.goto('./#/');
  await row(page).tap();
  await expect(page.getByTestId('gym-check').getByTestId('range-max')).toHaveValue('100');
});

test('a confirmed preset with no sign of a switch is never asked', async ({ page }) => {
  await confirmedPreset(page, 'lb');
  await expect(row(page)).toHaveCount(0);
});
