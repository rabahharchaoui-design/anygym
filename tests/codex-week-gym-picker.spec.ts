import { expect, test } from './fixtures';
import { dbAll, usePlan } from './workout-helpers';
import { typeRack } from './helpers/newGym';

test('gym picker switches gyms and Undo restores the active gym @matrix', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('./');
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  await page.getByTestId('settings-new-gym').tap();
  await page.getByTestId('preset-hotel').tap();
  await page.getByTestId('gym-name').fill('Travel gym');
  await typeRack(page); // PLAN G1b: the rack is typed, never the kind's
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Travel gym');
  await usePlan(page);
  const gyms = await dbAll<{ id: string; name: string; isActive: boolean }>(page, 'gyms');
  const original = gyms.find((gym) => gym.isActive)!;
  const travel = gyms.find((gym) => gym.name === 'Travel gym')!;
  const pill = page.getByTestId('gym-pill').first();
  await pill.tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  await expect(sheet.getByTestId(`gym-${original.id}`)).toHaveAttribute('aria-current', 'true');
  await sheet.getByTestId(`gym-${travel.id}`).tap();
  await expect(sheet).toHaveCount(0);
  await expect(pill).toContainText('Travel gym');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(pill).toContainText(original.name);
  await expect.poll(async () => (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((gym) => gym.isActive)?.id).toBe(original.id);
});
