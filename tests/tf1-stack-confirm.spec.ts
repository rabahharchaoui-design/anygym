import { expect, test, type Page } from './fixtures';
import type { Gym, WorkoutSet } from '../src/db/types';
import { largestText } from './helpers/largeText';
import { checkCurrent, dbAll, dbPut, exerciseView, loggedRows, quickWith, watchErrors } from './workout-helpers';

// TF1 A: a stack's pins can only be picked once the machine's step is answered at this gym. Before
// that a tap asks the step (SPEC 5.2 table, first use); a pin the answer does not have is never
// picked, so a 35 lb pin on a 10 lb stack can never be logged.

const weightSheet = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight' });
const stepsSheet = (page: Page) => page.getByRole('dialog', { name: 'Weight steps' });
const pin = (page: Page, lb: number) => weightSheet(page).getByRole('radio', { name: `Pin at ${lb} lb`, exact: true });

async function openLegExtension(page: Page) {
  await quickWith(page, [['leg extension', 'Leg Extension']]);
  const view = exerciseView(page, 'leg-extension');
  await view.getByTestId('weight-cell').first().tap();
  await expect(weightSheet(page)).toBeVisible();
  return view;
}

test('an unanswered stack asks the step first; a pin the answer lacks is never picked or logged', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openLegExtension(page);
  await expect(pin(page, 35)).toHaveAttribute('data-unconfirmed', 'true');
  // The dimmed pins say why, on screen and to VoiceOver; the unanswered link names the default.
  const line = weightSheet(page).getByTestId('stack-sub');
  await expect(line).toHaveText("First, confirm this machine's weight steps.");
  await expect(pin(page, 35)).toHaveAccessibleDescription("First, confirm this machine's weight steps.");
  await expect(weightSheet(page).getByRole('button', { name: 'Steps of 5 · Change', exact: true })).toBeVisible();

  await pin(page, 35).tap();
  await expect(stepsSheet(page)).toBeVisible();
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('–lb');
  await stepsSheet(page).getByRole('button', { name: 'Goes up by 10 lb' }).tap();
  await expect(stepsSheet(page)).toHaveCount(0);

  // 35 is not on a 10 lb stack: gone from the list, nothing picked.
  await expect(pin(page, 35)).toHaveCount(0);
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('–lb');
  await expect(weightSheet(page).getByRole('button', { name: 'Goes up by 10' })).toBeVisible();
  await expect(line).toHaveText('Use the number next to the pin on the weight stack');
  await expect(pin(page, 40)).not.toHaveAttribute('aria-describedby');

  // Answered now: one tap picks, no question.
  await pin(page, 40).tap();
  await expect(stepsSheet(page)).toHaveCount(0);
  await expect(pin(page, 40)).toHaveAttribute('aria-checked', 'true');
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('40lb');
  await weightSheet(page).getByRole('button', { name: 'Done' }).tap();
  await expect(weightSheet(page)).toHaveCount(0);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const sets = await dbAll<WorkoutSet>(page, 'sets');
  expect(sets.map((s) => s.load)).toEqual([expect.objectContaining({ kind: 'stack', stackValue: 40, total: 40 })]);
  expect(errors).toEqual([]);
});

test('answering with the suggested step picks the pin that was tapped (one extra tap only)', async ({ page }) => {
  await openLegExtension(page);
  await pin(page, 30).tap();
  await stepsSheet(page).getByRole('button', { name: 'Goes up by 5 lb' }).tap();
  await expect(stepsSheet(page)).toHaveCount(0);
  await expect(pin(page, 30)).toHaveAttribute('aria-checked', 'true');
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('30lb');
});

test('closing the question without an answer picks nothing', async ({ page }) => {
  await openLegExtension(page);
  await pin(page, 30).tap();
  await expect(stepsSheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(stepsSheet(page)).toHaveCount(0);
  await expect(pin(page, 30)).toHaveAttribute('aria-checked', 'false');
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('–lb');
});

test('a step already answered for this machine at this gym: a pin is one tap, never asked', async ({ page }) => {
  await quickWith(page, [['leg extension', 'Leg Extension']]);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { gyms: [{ ...gym, equipmentWeights: { ...gym.equipmentWeights, 'leg-extension': { kind: 'stack_step', value: 10 } } }] });
  await page.reload();
  await exerciseView(page, 'leg-extension').getByTestId('weight-cell').first().tap();
  await expect(pin(page, 50)).not.toHaveAttribute('data-unconfirmed', 'true');
  await pin(page, 50).tap();
  await expect(stepsSheet(page)).toHaveCount(0);
  await expect(weightSheet(page).getByTestId('stack-total')).toHaveText('50lb');
});

for (const big of [false, true]) {
  test(`the unanswered pins and their line fit the sheet with Done on screen${big ? ' (largest text)' : ''}`, async ({ page }, info) => {
    await openLegExtension(page);
    if (big) await largestText(page);
    const line = weightSheet(page).getByTestId('stack-sub');
    await expect(line).toHaveText("First, confirm this machine's weight steps.");
    const viewport = page.viewportSize()!;
    // Waits out the sheet's spring: Done whole on screen once it settles.
    await expect(weightSheet(page).getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
    // At the largest text the sheet's body scrolls (as before): the line is reached by scrolling.
    if (big) await line.scrollIntoViewIfNeeded();
    await expect(line).toBeInViewport({ ratio: 1 });
    await expect(weightSheet(page).getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
    const lineBox = (await line.boundingBox())!;
    expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(viewport.width);
    // Review evidence (round 2): WTS_SHOTS=<dir> saves the state as shown.
    if (process.env.WTS_SHOTS) await page.screenshot({ path: `${process.env.WTS_SHOTS}/unanswered-${info.project.name.replace(/ /g, '-')}${big ? '-largest' : ''}.png` });
  });
}

test('a pin picked at gym A is not carried to gym B where the step is not answered: the cell says Pick', async ({ page }) => {
  await quickWith(page, [['leg extension', 'Leg Extension']]);
  const gymA = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const gymB: Gym = { ...gymA, id: 'tf1-gym-b', name: 'Gym B', isActive: false, equipmentWeights: {}, equipmentCheckedAt: Date.now() };
  await dbPut(page, { gyms: [{ ...gymA, equipmentWeights: { ...gymA.equipmentWeights, 'leg-extension': { kind: 'stack_step', value: 10 } } }, gymB] });
  await page.reload();
  const view = exerciseView(page, 'leg-extension');
  await view.getByTestId('weight-cell').first().tap();
  await pin(page, 40).tap();
  await expect(stepsSheet(page)).toHaveCount(0);
  await weightSheet(page).getByRole('button', { name: 'Done' }).tap();
  await expect(weightSheet(page)).toHaveCount(0);
  await expect(view.getByTestId('weight-cell').first()).toContainText('40');

  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByTestId('gym-pill').tap();
  await page.getByRole('dialog').getByTestId('gym-tf1-gym-b').tap();
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)?.id).toBe('tf1-gym-b');
  await page.locator('[data-row="leg-extension"]').tap();
  await expect(view.getByTestId('weight-cell').first()).toHaveText('Pick');
  // The pins there ask the step first.
  await view.getByTestId('weight-cell').first().tap();
  await expect(pin(page, 40)).toHaveAttribute('data-unconfirmed', 'true');
  await expect(pin(page, 40)).toHaveAttribute('aria-checked', 'false');
});
