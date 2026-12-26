// The monkey (exercise view, iPhone SE, Dec 26) found "Set type" open over nothing, headed "Set 0": a finger
// that swept off a row left its long press running, and the sheet looked its set up by a stale copy.
import { expect, test, type Page } from './fixtures';
import { stillBox } from './helpers/touch';
import { touchSwipe } from './helpers/touchSwipe';
import { checkNext, exerciseView, loggedRows, quickWith, watchErrors } from './workout-helpers';

const SQUAT = 'barbell-back-squat';
const typeSheet = (page: Page) => page.getByRole('dialog', { name: 'Set type' });

/** Barbell Back Squat at 135 lb with two sets logged. */
async function twoLogged(page: Page) {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, SQUAT);
  await view.getByTestId('weight-cell').first().tap();
  const weight = page.getByRole('dialog', { name: 'Pick the weight' });
  await weight.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await weight.getByRole('button', { name: 'Done' }).tap();
  await expect(weight).toHaveCount(0);
  await checkNext(page, view, 1);
  await expect(loggedRows(view)).toHaveCount(1);
  await checkNext(page, view, 2);
  await expect(loggedRows(view)).toHaveCount(2);
  return view;
}

/** Resolves once the page's own clock is `ms` further: longer than a long press takes (480 ms). */
async function pagePast(page: Page, ms: number) {
  const from = await page.evaluate(() => performance.now());
  await expect.poll(() => page.evaluate(() => performance.now())).toBeGreaterThan(from + ms);
}

test('a set logged before the last one: its Set type sheet names that set @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await twoLogged(page);
  for (const n of [1, 2]) {
    await loggedRows(view).nth(n - 1).getByTestId('set-type').tap();
    await expect(typeSheet(page).getByRole('heading', { level: 2 })).toHaveText(`Set ${n}`);
    await page.keyboard.press('Escape');
    await expect(typeSheet(page)).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('a finger that sweeps off a row in one move never opens its menu later', async ({ page }) => {
  const view = await twoLogged(page);
  const b = await stillBox(loggedRows(view).first());
  await touchSwipe(page, { x: b.x + b.width / 2, y: b.y + b.height / 2, dx: 0, dy: b.height * 1.5, steps: 1 });
  await pagePast(page, 700);
  await expect(typeSheet(page)).toHaveCount(0);
});

test('a mouse pressed on a row and moved off it, still down, never opens its menu', async ({ page }) => {
  const view = await twoLogged(page);
  const b = await stillBox(loggedRows(view).first());
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 2);
  await pagePast(page, 700);
  await expect(typeSheet(page)).toHaveCount(0);
  await page.mouse.up();
});

test('the set goes while its Set type sheet is open: the sheet closes, and Undo never brings it back', async ({ page, context }) => {
  const view = await twoLogged(page);
  const other = await context.newPage();
  await other.goto(page.url());
  const there = exerciseView(other, SQUAT);
  await expect(loggedRows(there)).toHaveCount(2);
  await loggedRows(view).nth(1).getByTestId('set-type').tap();
  await expect(typeSheet(page).getByRole('heading', { level: 2 })).toHaveText('Set 2');
  // Removed in the other tab: gone from here once that delete is saved.
  await loggedRows(there).nth(1).getByTestId('set-type').tap();
  await typeSheet(other).getByTestId('remove-set').tap();
  await expect(loggedRows(view)).toHaveCount(1, { timeout: 20_000 });
  await expect(typeSheet(page)).toHaveCount(0);
  await other.getByRole('button', { name: 'Undo' }).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  await expect(typeSheet(page)).toHaveCount(0);
});

test('Escape and Back close the Set type sheet, also right after one of its explainers', async ({ page }) => {
  const view = await twoLogged(page);
  const explainer = page.getByRole('dialog').and(page.locator(':not([aria-label="Set type"])'));
  for (const close of [() => page.keyboard.press('Escape'), () => page.goBack()]) {
    await loggedRows(view).first().getByTestId('set-type').tap();
    await typeSheet(page).getByRole('button', { name: 'What is Drop set?' }).tap();
    await expect(explainer).toHaveCount(1);
    await close();
    await expect(explainer).toHaveCount(0);
    await expect(typeSheet(page)).toHaveCount(1);
    await close();
    await expect(typeSheet(page)).toHaveCount(0);
  }
});
