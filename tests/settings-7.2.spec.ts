// PLAN 7.2 (SPEC 5.3, 8.7, 12.3, 12.4): Gyms → Equipment weights, You → Rest timer default, and
// proofs for two built things (Run settings, the music links).
import { test, expect, type Page } from './fixtures';
import { checkCurrent, dbAll, dbPut, quickWith, usePlan } from './workout-helpers';
import { largestText } from './helpers/largeText';
import type { Gym, Profile } from '../src/db/types';

const device = () => test.info().project.name.replace(/ /g, '-');
const shot = (page: Page, name: string) => page.screenshot({ path: `reports/monolith/7.2/${name}-${device()}.png` });

async function activeGym(page: Page): Promise<Gym> {
  await page.goto('./');
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).length).toBeGreaterThan(0);
  return (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
}

/** A gym with a Smith machine, no EZ bar, and one plate machine answered: what the page must list. */
async function seedGym(page: Page): Promise<Gym> {
  const gym = await activeGym(page);
  const seeded: Gym = {
    ...gym,
    unit: 'lb',
    equipment: ['barbell_rack', 'flat_bench', 'smith_machine', 'leg_press'],
    bars: { ...gym.bars, smith: null, ez_curl: null, trap: null },
    equipmentWeights: { 'leg-press': { kind: 'starting_resistance', value: 100 } },
    machineHorns: {},
  };
  await dbPut(page, { gyms: [seeded] });
  return seeded;
}

async function openWeights(page: Page, gym: Gym) {
  await page.goto(`./#/settings/gyms/${gym.id}`);
  await page.getByTestId('equipment-weights').tap();
  await expect(page).toHaveURL(new RegExp(`#/settings/gyms/${gym.id}/weights$`));
  await expect(page.getByRole('heading', { name: 'Equipment weights' })).toBeVisible();
}

async function setSmith(page: Page, keys: string[]) {
  await page.getByTestId('weight-row-smith_machine').tap();
  const sheet = page.getByRole('dialog', { name: 'Smith machine bar' });
  await expect(sheet).toBeVisible();
  for (const k of keys) await sheet.getByRole('button', { name: k, exact: true }).tap();
  await sheet.getByRole('button', { name: 'Save bar weight' }).tap();
  await expect(sheet).toHaveCount(0);
}

/** The weight sheet of the current row: cleared, one 45 per side, and its total. */
async function totalWith45(page: Page) {
  await page.locator('[data-testid^="exercise-"]').getByTestId('weight-cell').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await expect(sheet.getByTestId('bar-question')).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Clear', exact: true }).dispatchEvent('click');
  await sheet.getByRole('button', { name: 'Add 45 lb plate to each side', exact: true }).dispatchEvent('click');
  return sheet;
}

test('Equipment weights: only this gym, Not set, the Smith bar the workout loads follows the change, Back to the gym @matrix', async ({ page }) => {
  const gym = await seedGym(page);
  await openWeights(page, gym);
  // Only what it has or answered: the Smith bar (not set) and the leg press; no EZ, no trap bar.
  const rows = page.locator('[data-testid^="weight-row-"]');
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId('weight-value-smith_machine')).toHaveText('Not set');
  await expect(page.getByTestId('weight-row-leg-press')).toContainText('Leg Press');
  await expect(page.getByTestId('weight-value-leg-press')).toHaveText('Starts at 100 lb');
  await expect(page.getByTestId('weight-row-ez_curl_bar')).toHaveCount(0);
  await expect(page.getByTestId('weight-row-trap_bar')).toHaveCount(0);
  await shot(page, 'equipment-weights');

  await setSmith(page, ['2', '5']);
  await expect(page.getByTestId('weight-value-smith_machine')).toHaveText('25 lb');
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)?.bars.smith).toBe(25);
  await shot(page, 'equipment-weights-set');

  // Back returns to the gym.
  await page.getByRole('link', { name: 'Back to the gym' }).tap();
  await expect(page).toHaveURL(new RegExp(`#/settings/gyms/${gym.id}$`));
  await expect(page.getByTestId('edit-equipment')).toBeVisible();

  // The workout loads the 25 lb bar: 25 + 2 × 45 = 115.
  await quickWith(page, [['smith', 'Smith Machine Upright Row']]);
  const workout = page.url();
  let sheet = await totalWith45(page);
  await expect(sheet.getByTestId('plate-total')).toHaveText('115lb');
  await sheet.getByRole('button', { name: 'Close' }).tap();

  // Changed to 35 lb: the next numbers follow (35 + 2 × 45 = 125).
  await openWeights(page, gym);
  await setSmith(page, ['3', '5']);
  await expect(page.getByTestId('weight-value-smith_machine')).toHaveText('35 lb');
  await page.goto(workout);
  sheet = await totalWith45(page);
  await expect(sheet.getByTestId('plate-total')).toHaveText('125lb');
});

test('Equipment weights: a gym with nothing that needs a weight says so @matrix', async ({ page }) => {
  const gym = await activeGym(page);
  await dbPut(page, { gyms: [{ ...gym, equipment: ['dumbbells', 'flat_bench'], bars: { ...gym.bars, smith: null, ez_curl: null, trap: null }, equipmentWeights: {}, machineHorns: {} }] });
  await openWeights(page, gym);
  await expect(page.getByTestId('weights-empty')).toHaveText('This gym has no equipment that needs a weight.');
  await expect(page.locator('[data-testid^="weight-row-"]')).toHaveCount(0);
});

async function setRestDefault(page: Page, moreTaps: number) {
  await page.goto('./#/settings');
  const rest = page.getByTestId('settings-rest');
  await rest.scrollIntoViewIfNeeded();
  await expect(rest.getByTestId('stepper-rest')).toHaveText('90');
  for (let i = 0; i < moreTaps; i++) await rest.getByRole('button', { name: 'More rest' }).tap();
  await expect.poll(async () => (await dbAll<Profile>(page, 'profile'))[0]?.restDefaultSec).toBe(90 + 30 * moreTaps);
}

const restTotal = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('anygym-rest') ?? 'null')?.totalSec as number | undefined);

test('Rest default: an exercise added by hand rests for it, and it stays after a reload @matrix', async ({ page }) => {
  await setRestDefault(page, 2);
  await page.reload();
  await expect(page.getByTestId('settings-rest').getByTestId('stepper-rest')).toHaveText('150');
  await shot(page, 'rest-default');
  await quickWith(page, [['wide grip pull', 'Wide Grip Pull Up']]);
  await checkCurrent(page.getByTestId('exercise-wide-grip-pull-up')).tap();
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await expect.poll(() => restTotal(page)).toBe(150);
});

test('Rest default: a plan rest still wins @matrix', async ({ page }) => {
  await setRestDefault(page, 2);
  await usePlan(page, 'plan-no-equipment-3-day');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  // The plan's first lift states 90 s.
  await page.getByRole('button', { name: 'Start Bodyweight Squat' }).tap();
  await checkCurrent(page.locator('[data-testid^="exercise-"]').first()).tap();
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await expect.poll(() => restTotal(page)).toBe(90);
});

test('320 floor and largest text: the rest row and Equipment weights fit without sideways scroll @matrix', async ({ page }) => {
  test.skip(!['320 floor', 'iPhone SE'].includes(test.info().project.name), 'small screens');
  const gym = await seedGym(page);
  await page.goto('./#/settings');
  const rest = page.getByTestId('settings-rest');
  await rest.scrollIntoViewIfNeeded();
  await largestText(page);
  const box = (await rest.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await rest.scrollIntoViewIfNeeded();
  await shot(page, 'rest-default-large-text');
  await openWeights(page, gym);
  await largestText(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const id of ['smith_machine', 'leg-press']) {
    const b = (await page.getByTestId(`weight-value-${id}`).boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
  }
  await shot(page, 'equipment-weights-large-text');
});

test('Run settings: auto pause is on by default and the voice frequency stays after a reload @matrix', async ({ page }) => {
  await page.goto('./#/run');
  await page.getByTestId('run-settings').tap();
  const sheet = page.getByTestId('run-settings-sheet');
  await expect(sheet.getByRole('switch', { name: 'Auto pause' })).toHaveAttribute('aria-checked', 'true');
  const voice = sheet.getByRole('switch', { name: 'Voice coach' });
  if ((await voice.getAttribute('aria-checked')) !== 'true') await voice.tap();
  await sheet.getByTestId('voice-splits').getByRole('radio', { name: 'Each 2nd' }).tap();
  await expect(sheet.getByTestId('voice-splits').getByRole('radio', { name: 'Each 2nd' })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByTestId('run-settings-done').tap();
  await expect(sheet).toHaveCount(0);
  await page.reload();
  await page.getByTestId('run-settings').tap();
  await expect(page.getByTestId('voice-splits').getByRole('radio', { name: 'Each 2nd' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Auto pause' })).toHaveAttribute('aria-checked', 'true');
});

test('Music links open Spotify and Apple Music by their https links @matrix', async ({ page }) => {
  await page.goto('./#/run');
  const spotify = page.getByRole('link', { name: 'Open Spotify' });
  const apple = page.getByRole('link', { name: 'Open Apple Music' });
  await expect(spotify).toHaveAttribute('href', 'https://open.spotify.com/');
  await expect(apple).toHaveAttribute('href', 'https://music.apple.com/');
  for (const link of [spotify, apple]) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
  }
});
