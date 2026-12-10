import { expect, test, type Page } from './fixtures';
import { dbAll, exerciseView, quickWith, watchErrors } from './workout-helpers';

// Weights audit MAJOR 4 (W4cable), SPEC 5.2-5.3: two cable stations at one gym keep their own stack
// step. The gym's first cable answer is where the others start; setting one never changes another,
// and both answers hold after a reload. Runs at 393 x 852
// on the iPhone 15 project (and every other project).
const PUSHDOWN = 'cable-tricep-pushdown';
const ROW = 'cable-seated-close-grip-row';
const picker = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight', exact: true });

async function openPickerOf(page: Page, id: string) {
  if (!(await exerciseView(page, id).isVisible())) {
    if (await page.getByRole('button', { name: 'Back to the list' }).isVisible()) await page.getByRole('button', { name: 'Back to the list' }).tap();
    await page.getByTestId(`row-${id}`).tap();
  }
  await exerciseView(page, id).getByTestId('weight-cell').first().tap();
  await expect(picker(page)).toBeVisible();
}

async function setStep(page: Page, from: string, to: 5 | 10) {
  await picker(page).getByRole('button', { name: from }).tap();
  const sheet = page.getByRole('dialog', { name: 'Weight steps' });
  await sheet.getByRole('button', { name: `Goes up by ${to} lb`, exact: true }).tap();
  await expect(sheet).toHaveCount(0);
}

async function closePicker(page: Page) {
  await picker(page).getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(picker(page)).toHaveCount(0);
}

async function expectStation(page: Page, id: string, step: 5 | 10) {
  await openPickerOf(page, id);
  await expect(picker(page).getByRole('button', { name: `Goes up by ${step}`, exact: true })).toBeVisible();
  await expect(picker(page).getByRole('radio', { name: 'Pin at 15 lb', exact: true })).toHaveCount(step === 5 ? 1 : 0);
  await expect(picker(page).getByRole('radio', { name: 'Pin at 20 lb', exact: true })).toHaveCount(1);
  await closePicker(page);
}

test('two cable stations keep their own stack step after a reload @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await quickWith(page, [['pushdown', 'Cable Tricep Pushdown'], ['close grip row', 'Cable Seated Close Grip Row']]);

  await openPickerOf(page, PUSHDOWN);
  await setStep(page, 'Steps of 5 · Change', 10);
  await expect(picker(page).getByRole('button', { name: 'Goes up by 10', exact: true })).toBeVisible();
  await closePicker(page);

  // The other station starts from the gym's first cable answer (the shared default), shown as a
  // normal answered step, then gets its own; the first station is not changed by it.
  await openPickerOf(page, ROW);
  await expect(picker(page).getByRole('button', { name: 'Goes up by 10', exact: true })).toBeVisible();
  await expect(picker(page).getByRole('radio', { name: 'Pin at 15 lb', exact: true })).toHaveCount(0);
  await setStep(page, 'Goes up by 10', 5);
  await expect(picker(page).getByRole('button', { name: 'Goes up by 5', exact: true })).toBeVisible();
  await closePicker(page);

  await page.reload();
  // The workout comes back on its list or on the exercise that was open.
  await expect(page.getByTestId(`row-${PUSHDOWN}`).or(exerciseView(page, PUSHDOWN)).or(exerciseView(page, ROW)).first()).toBeVisible();
  await expectStation(page, PUSHDOWN, 10);
  await expectStation(page, ROW, 5);

  const gym = (await dbAll<{ isActive: boolean; equipmentWeights: Record<string, unknown> }>(page, 'gyms')).find((g) => g.isActive)!;
  expect(gym.equipmentWeights).toMatchObject({
    [`cable_station:${PUSHDOWN}`]: { kind: 'stack_step', value: 10 },
    [`cable_station:${ROW}`]: { kind: 'stack_step', value: 5 },
    cable_station: { kind: 'stack_step', value: 10 },
  });
  expect(errors).toEqual([]);
});
