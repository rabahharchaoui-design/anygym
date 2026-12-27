// lb / kg on You: the rack and the machine answers a person gave in one unit are kept for that unit, and
// a unit never answered asks (no preset shown as the gym's own rack). The Undo window is over in every
// switch back here (the page's clock is moved), so only the switch itself can bring the rack back.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { dbAll, dbPut, quickWith, seedFinished, watchErrors } from './workout-helpers';

type Gym = { id: string; isActive: boolean; unit: string; dumbbellRange: { min: number; max: number; step: number } | null; [key: string]: unknown };

const ID = 'dumbbell-bench-press';
/** 3.125, 6.25 ... 50: a rack with odd weights, confirmed by hand. */
const RACK = { min: 3.125, max: 50, step: 3.125 };
const ANSWERS = {
  leg_press: { kind: 'starting_resistance', value: 118 },
  trap_bar: { kind: 'bar_weight', value: 55 },
  lat_pulldown: { kind: 'stack_step', value: 12.5 },
};

const activeGym = async (page: Page) => (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;

/** The active gym, confirmed by hand in lb: an odd rack, own bars, stack step, one plate off, machine answers. */
async function confirmedLbGym(page: Page): Promise<Gym> {
  await page.clock.install();
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const g = await activeGym(page);
  const plateInventory = (g.plateInventory as Array<{ weight: number; enabled: boolean }>).map((p) => (p.weight === 35 ? { ...p, enabled: false } : p));
  const mine = { ...g, dumbbellRange: RACK, bars: { ...(g.bars as object), trap: 55, smith: 15 }, stackStep: 10, plateInventory, equipmentWeights: ANSWERS, equipmentCheckedAt: 1_700_000_000_000 };
  await dbPut(page, { gyms: [mine] });
  await page.reload();
  return mine;
}

/** Units on You, then past the Undo toast. */
async function switchTo(page: Page, unit: 'lb' | 'kg') {
  await page.goto('./#/settings');
  await page.getByTestId('settings-units').getByRole('radio', { name: unit, exact: true }).tap();
  await expect(page.getByTestId('toast-text').filter({ hasText: `Units changed to ${unit}` })).toBeVisible();
  await expect.poll(async () => (await activeGym(page)).unit).toBe(unit);
  await page.clock.runFor(UNDO_MS + 1000);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
}

async function openPicker(page: Page) {
  await page.getByTestId(`exercise-${ID}`).getByTestId('weight-cell').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  return sheet;
}

test('the picker offers only the confirmed rack: none in kg until it is asked, the same one back in lb @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await confirmedLbGym(page);
  await seedFinished(page, { [ID]: [{ reps: 10, load: { kind: 'dumbbell_each', unit: 'lb', total: 50 } }] });
  await page.reload();
  const history = await dbAll(page, 'sets');
  await quickWith(page, [['dumbbell bench', 'Dumbbell Bench Press']]);
  const workout = page.url();
  const inLb = await (await openPicker(page)).getByRole('option').allTextContents();
  expect(inLb.slice(0, 3)).toEqual(['3.125', '6.25', '9.375']);

  await switchTo(page, 'kg');
  await page.goto(workout);
  const kg = await openPicker(page);
  await expect(kg.getByText('No dumbbells set for this gym')).toBeVisible();
  await expect(kg.getByRole('option')).toHaveCount(0);

  await switchTo(page, 'lb');
  await page.goto(workout);
  await expect((await openPicker(page)).getByRole('option')).toHaveText(inLb);
  // What was logged is never touched by a unit switch.
  expect(await dbAll(page, 'sets')).toEqual(history);
  expect(errors).toEqual([]);
});

test('kg is asked with the gym check, and each unit then keeps its own rack and answers @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  const lb = await confirmedLbGym(page);
  await page.goto('./#/');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await expect(page.getByTestId('gym-check-row')).toHaveCount(0);

  await switchTo(page, 'kg');
  expect(await activeGym(page)).toMatchObject({ dumbbellRange: null, equipmentWeights: {}, bars: { olympic: 20, trap: null, smith: null } });
  await page.goto('./#/');
  await page.getByTestId('gym-check-row').tap();
  const check = page.getByTestId('gym-check');
  await expect(check.getByTestId('dumbbell-range')).toContainText('in kg');
  for (const [field, value] of [['min', '2'], ['max', '24'], ['step', '2']] as const) {
    await expect(check.getByTestId(`range-${field}`)).toHaveValue('');
    await check.getByTestId(`range-${field}`).fill(value);
  }
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('gym-check-row')).toHaveCount(0);

  await switchTo(page, 'lb');
  const back = await activeGym(page);
  for (const key of ['unit', 'dumbbellRange', 'bars', 'stackStep', 'plateInventory', 'equipmentWeights']) expect(back[key], key).toEqual(lb[key]);
  await page.goto('./#/');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await expect(page.getByTestId('gym-check-row')).toHaveCount(0);

  await switchTo(page, 'kg');
  expect((await activeGym(page)).dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
  expect(errors).toEqual([]);
});

test('Dumbbells off in one unit, then a switch: turned on again, each unit has its own rack back @matrix', async ({ page }) => {
  const lb = await confirmedLbGym(page);
  const KG = { min: 2, max: 24, step: 2 };
  const otherUnit = { unit: 'kg', dumbbellRange: KG, bars: { olympic: 20, trap: null, smith: null, ez: null }, stackStep: 5, plateInventory: [], equipmentWeights: {}, equipmentCheckedAt: 1_700_000_000_000 };
  await dbPut(page, { gyms: [{ ...lb, otherUnit }] });
  const dumbbells = page.getByTestId('equip-dumbbells');
  await page.goto(`./#/settings/gyms/${lb.id as string}/equipment`);
  await dumbbells.tap();
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toBeNull();

  await switchTo(page, 'kg');
  expect((await activeGym(page)).dumbbellRange).toBeNull();
  await page.goto(`./#/settings/gyms/${lb.id as string}/equipment`);
  await expect(dumbbells).toHaveAttribute('aria-pressed', 'false');
  await dumbbells.tap();
  await expect(page.getByTestId('range-max')).toHaveValue('24');
  expect((await activeGym(page)).dumbbellRange).toEqual(KG);
  await switchTo(page, 'lb');
  expect((await activeGym(page)).dumbbellRange).toEqual(RACK);
});

test("a gym still on the app's own unconfirmed preset is a new gym in kg: dumbbells to pick, and the same question on Today", async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await expect(page.getByTestId('gym-check-row')).toBeVisible();
  await switchTo(page, 'kg');
  await page.goto('./#/');
  await expect(page.getByTestId('gym-check-row')).toBeVisible();
  await quickWith(page, [['dumbbell bench', 'Dumbbell Bench Press']]);
  await expect((await openPicker(page)).getByRole('option').first()).toHaveText('2');
});

test('Undo inside its window puts the whole gym back exactly', async ({ page }) => {
  const lb = await confirmedLbGym(page);
  await page.goto('./#/settings');
  await page.getByTestId('settings-units').getByRole('radio', { name: 'kg', exact: true }).tap();
  await expect.poll(async () => (await activeGym(page)).unit).toBe('kg');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByTestId('toast-text').filter({ hasText: 'Back to lb' })).toBeVisible();
  expect(await activeGym(page)).toEqual(lb);
});
