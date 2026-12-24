import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

// TF1 B (round 2): a half typed dumbbell rack in the gym check on switch never touches the saved
// rack. Looks right waits (with its reason) until the fields hold a valid rack or dumbbells are off,
// so the check is never confirmed on a rack the fields do not show; closing keeps the old rack and
// the check asks again.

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

const RACK = { min: 5, max: 50, step: 5 };

test('typing "1" then "10" over the heaviest: Looks right waits on "1", the rack saves 5/10/5 with no null between', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  const ok = page.getByTestId('gym-check-ok');
  const max = check.getByTestId('range-max');
  await max.fill('1');
  await expect(ok).toBeDisabled();
  await expect(page.getByRole('note').filter({ hasText: 'Finish the dumbbells, or turn them off' })).toBeVisible();
  expect((await gymOf(page, hotel.id)).dumbbellRange).toEqual(RACK);
  await max.pressSequentially('0');
  await expect.poll(async () => (await gymOf(page, hotel.id)).dumbbellRange).toEqual({ min: 5, max: 10, step: 5 });
  await expect(ok).toBeEnabled();
  await ok.tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Rack Hotel');
  expect((await gymOf(page, hotel.id)).equipmentCheckedAt).toEqual(expect.any(Number));
});

test('closing the sheet mid edit keeps the old rack, leaves the check unconfirmed, and it asks again', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  await check.getByTestId('range-max').fill('');
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(check).toHaveCount(0);
  const after = await gymOf(page, hotel.id);
  expect(after.dumbbellRange).toEqual(RACK);
  expect(after.equipment).toContain('dumbbells');
  expect(after.equipmentCheckedAt).toBeUndefined();

  await page.getByTestId('gym-pill').first().tap();
  await page.getByTestId('gym-tf1-rack-hotel').tap();
  await expect(page.getByTestId('gym-check')).toBeVisible();
  await expect(page.getByTestId('gym-check').getByTestId('range-max')).toHaveValue('50');
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
});

test('Not now mid edit switches with the old rack and asks again; dumbbells off then on brings the saved rack back', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  await check.getByTestId('range-step').fill('');
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();
  // Turning dumbbells off is the way to say none: Looks right is free again, as before.
  const dumbbells = check.getByTestId('equip-dumbbells');
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, hotel.id)).equipment).not.toContain('dumbbells');
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  await dumbbells.tap();
  await expect.poll(async () => (await gymOf(page, hotel.id)).equipment).toContain('dumbbells');
  await expect(check.getByTestId('range-step')).toHaveValue('5');
  expect((await gymOf(page, hotel.id)).dumbbellRange).toEqual(RACK);
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();

  await check.getByTestId('range-min').fill('');
  await page.getByTestId('gym-check-later').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Rack Hotel');
  const after = await gymOf(page, hotel.id);
  expect(after.dumbbellRange).toEqual(RACK);
  expect(after.equipmentCheckedAt).toBeUndefined();
});

test('a half typed rack stays held when another equipment tile is tapped (bug hunt Dec 24, item 2)', async ({ page }) => {
  const { check, hotel } = await openCheck(page);
  const ok = page.getByTestId('gym-check-ok');
  await check.getByTestId('range-max').fill('');
  await expect(ok).toBeDisabled();
  const kettlebells = check.getByTestId('equip-kettlebells');
  const before = await kettlebells.getAttribute('aria-pressed');
  await kettlebells.tap();
  await expect(kettlebells).not.toHaveAttribute('aria-pressed', before!);
  await expect.poll(async () => (await gymOf(page, hotel.id)).equipment.includes('kettlebells')).toBe(before !== 'true');
  // The fields still show no heaviest: Looks right waits, and the saved rack is untouched.
  await expect(check.getByTestId('range-max')).toHaveValue('');
  await expect(ok).toBeDisabled();
  await expect(page.getByRole('note').filter({ hasText: 'Finish the dumbbells, or turn them off' })).toBeVisible();
  expect((await gymOf(page, hotel.id)).dumbbellRange).toEqual(RACK);
  // A valid rack frees it again.
  await check.getByTestId('range-max').fill('50');
  await expect(ok).toBeEnabled();
});
