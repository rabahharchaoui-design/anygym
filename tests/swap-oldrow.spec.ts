// PLAN SWAP1 follow up (tester, Dec 26): a swap after a logged set left the old lift half open. It still
// offered sets 2 and 3 with "Log set", and its "+ Add set" put a set on the NEW lift. Now the old lift is
// closed at exactly what was logged (its sets can still be edited, deleted and brought back); what is left
// of the slot, and any set added by hand, is the new lift's. No step here changes a logged set.
import { expect, test, type Locator, type Page } from './fixtures';
import { checkCurrent, checkNext, dbAll, exerciseView, loggedRows, pickPin, quickWith, usePlan, watchErrors } from './workout-helpers';

// The question's own number ("13 exercises left") is read here, so it is never answered for this spec.
test.use({ finishAsk: 'ask' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => {
  test.skip(!['iPhone 15', 'iPhone SE'].includes(info.project.name), 'iPhone 15 and iPhone SE');
  test.setTimeout(90_000); // several screens each, on a busy machine
});

const OLD = 'machine-lying-leg-curl';
const OLD_NAME = 'Machine Lying Leg Curl';
const NEW = 'Seated_Leg_Curl';
const NEW_NAME = 'Seated Leg Curl';
const THIRD = 'Natural_Glute_Ham_Raise';

type Row = { id: string; exerciseId: string; order: number };
/** The whole `sets` table, in logged order: compared before and after every step. */
const table = async (page: Page) => (await dbAll<Row>(page, 'sets')).sort((a, b) => a.order - b.order);

const row = (page: Page, id: string) => page.getByTestId(`row-${id}`);
const todo = (view: Locator) => view.getByTestId('set-todo');
const toList = (page: Page) => page.getByRole('button', { name: 'Back to the list' }).tap();

async function open(page: Page, id: string) {
  await row(page, id).tap();
  await expect(exerciseView(page, id)).toBeVisible();
  return exerciseView(page, id);
}

/** Picks 50 lb for the current set (it carries to the ones below) and logs it. */
async function logFirst(page: Page, view: Locator) {
  await view.getByTestId('weight-hero').tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await pickPin(sheet, 'Pin at 50 lb');
  await sheet.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(sheet).toHaveCount(0);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
}

async function replace(page: Page, name: string, to: string) {
  await page.getByRole('button', { name: `More for ${name}` }).tap();
  await page.getByTestId('replace-row').tap();
  const sheet = page.getByTestId('swap-sheet');
  await expect(sheet).toBeVisible();
  if ((await sheet.getAttribute('data-mode')) === 'deck') await sheet.getByTestId('swap-all').tap();
  await sheet.getByTestId(`swap-choice-${to}`).tap();
  const view = exerciseView(page, to);
  await expect(view).toBeVisible();
  // A lift this gym has not seen says how it is loaded first, once.
  const ask = page.getByRole('dialog', { name: 'How do you load this?' });
  await expect(ask.or(todo(view).first()).first()).toBeVisible();
  if (await ask.isVisible()) {
    await ask.getByRole('button', { name: /Machine with a pin/ }).tap();
    await expect(ask).toHaveCount(0);
  }
  await expect(todo(view).first()).toBeVisible();
}

/** Classic 5 Day, Day 1, the leg curl (3 sets) with one set logged, in its exercise view. */
async function curlWithOne(page: Page) {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const view = await open(page, OLD);
  await expect(todo(view)).toHaveCount(3);
  await logFirst(page, view);
  return view;
}

/** The old lift offers nothing more: its logged sets, no line to do, no Log set, no Add set. */
async function closed(page: Page, view: Locator, sets: number, by: string) {
  await expect(loggedRows(view)).toHaveCount(sets);
  await expect(todo(view)).toHaveCount(0);
  await expect(page.getByTestId('log-set')).toHaveCount(0);
  await expect(view.getByTestId('add-set')).toHaveCount(0);
  await expect(view.getByTestId('set-target')).toHaveText(`${sets} ${sets === 1 ? 'set' : 'sets'} logged`);
  await expect(view.getByTestId('swapped-for')).toHaveText(`Swapped for ${by}`);
}

/** "13 exercises left", as Finish asks it; the workout goes on. */
async function exercisesLeft(page: Page): Promise<number> {
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const ask = page.getByTestId('finish-ask');
  await expect(ask).toHaveAttribute('data-ask', 'left');
  const n = parseInt((await ask.getByRole('heading').textContent()) ?? '', 10);
  await ask.getByRole('button', { name: 'Keep going' }).tap();
  await expect(ask).toHaveCount(0);
  return n;
}

test('after one logged set and a swap, the old lift is closed at that set and the new one takes the rest', async ({ page }) => {
  const errors = watchErrors(page);
  const old = await curlWithOne(page);
  await expect(old.getByTestId('set-target')).toContainText('Set 2 of 3');
  const before = await table(page);
  await toList(page);
  const left = await exercisesLeft(page);
  await open(page, OLD);
  await replace(page, OLD_NAME, NEW);
  const now = exerciseView(page, NEW);
  await expect(now.getByTestId('set-target')).toContainText('Set 1 of 2');
  await expect(todo(now)).toHaveCount(2);
  expect(await table(page)).toEqual(before);

  await toList(page);
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, OLD)).toHaveAttribute('data-state', 'done');
  await expect(row(page, NEW)).toContainText('2 sets');
  await expect(row(page, NEW)).toHaveAttribute('data-state', 'next');
  // One slot, still one exercise left.
  expect(await exercisesLeft(page)).toBe(left);

  await closed(page, await open(page, OLD), 1, NEW_NAME);
  // A reload shows the same.
  await page.reload();
  await closed(page, exerciseView(page, OLD), 1, NEW_NAME);
  expect(await table(page)).toEqual(before);

  // The new lift's own Add set is its own.
  await toList(page);
  const again = await open(page, NEW);
  await again.getByTestId('add-set').tap();
  await expect(todo(again)).toHaveCount(3);
  await expect(again.getByTestId('set-target')).toContainText('Set 1 of 3');
  await toList(page);
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, NEW)).toContainText('3 sets');
  expect(await table(page)).toEqual(before);

  // Restore: the plan's lift is open again with its logged set and the weight picked for the rest.
  await page.getByTestId(`swap-line-${NEW}`).getByRole('button', { name: /^Restore/ }).tap();
  await expect(row(page, NEW)).toHaveCount(0);
  await expect(row(page, OLD)).toContainText('3 sets');
  await expect(row(page, OLD)).toContainText('1 of 3');
  expect(await exercisesLeft(page)).toBe(left);
  const back = await open(page, OLD);
  await expect(back.getByTestId('set-target')).toContainText('Set 2 of 3');
  await expect(todo(back)).toHaveCount(2);
  await expect(back.getByTestId('weight-cell').first()).toHaveText('50');
  await expect(back.getByTestId('add-set')).toBeVisible();
  expect(await table(page)).toEqual(before);

  // Its last two sets close the exercise, and Replace is then off: nothing is left to replace.
  await checkNext(page, back, 2);
  await expect(loggedRows(back)).toHaveCount(2);
  await checkNext(page, back, 3);
  await expect(loggedRows(back)).toHaveCount(3);
  await toList(page);
  expect(await exercisesLeft(page)).toBe(left - 1);
  await open(page, OLD);
  await page.getByRole('button', { name: `More for ${OLD_NAME}` }).tap();
  await expect(page.getByTestId('replace-row')).toBeDisabled();
  await expect(page.getByTestId('replace-row')).toContainText('All its sets are done');
  expect((await table(page))[0]).toEqual(before[0]);
  expect(errors).toEqual([]);
});

test('the old lift keeps Edit and Delete with Undo; the set comes back exactly', async ({ page }) => {
  const errors = watchErrors(page);
  await curlWithOne(page);
  await replace(page, OLD_NAME, NEW);
  await toList(page);
  const old = await open(page, OLD);
  const before = await table(page);

  // Edit: that set alone, and the lift stays closed.
  await loggedRows(old).first().getByRole('button', { name: /Edit$/ }).tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await edit.getByRole('button', { name: 'More reps' }).tap();
  await edit.getByRole('button', { name: 'Save' }).tap();
  await expect(edit).toHaveCount(0);
  await closed(page, old, 1, NEW_NAME);
  const edited = await table(page);
  expect(edited).toHaveLength(1);
  expect(edited[0]).toMatchObject({ id: before[0]!.id, exerciseId: OLD, order: before[0]!.order });

  // Delete: nothing logged on it any more, so its row goes and the new lift has all 3 sets; Undo puts both back.
  await loggedRows(old).first().getByRole('button', { name: /Edit$/ }).tap();
  await edit.getByRole('button', { name: 'Delete set' }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect(row(page, OLD)).toHaveCount(0);
  await expect(row(page, NEW)).toContainText('3 sets');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, NEW)).toContainText('2 sets');
  expect(await table(page)).toEqual(edited);
  await closed(page, await open(page, OLD), 1, NEW_NAME);

  // Remove set (the number's sheet): the set goes with its place, so the new lift keeps its 2; Undo again.
  await loggedRows(old).first().getByTestId('set-type').tap();
  await page.getByRole('dialog', { name: 'Set type' }).getByTestId('remove-set').tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect(row(page, OLD)).toHaveCount(0);
  await expect(row(page, NEW)).toContainText('2 sets');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, NEW)).toContainText('2 sets');
  expect(await table(page)).toEqual(edited);
  expect(errors).toEqual([]);
});

test('a second swap after a set on the new lift: three rows, only the last one open', async ({ page }) => {
  const errors = watchErrors(page);
  await curlWithOne(page);
  await replace(page, OLD_NAME, NEW);
  await logFirst(page, exerciseView(page, NEW));
  const before = await table(page);
  expect(before.map((s) => s.exerciseId)).toEqual([OLD, NEW]);
  await replace(page, NEW_NAME, THIRD);
  const third = exerciseView(page, THIRD);
  await expect(third.getByTestId('set-target')).toContainText('Set 1 of 1');
  const thirdName = (await third.getByRole('heading', { level: 2 }).first().getAttribute('aria-label'))!;
  await toList(page);
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, NEW)).toContainText('1 set');
  await expect(row(page, THIRD)).toContainText('1 set');
  await expect(row(page, THIRD)).toHaveAttribute('data-state', 'next');
  await closed(page, await open(page, OLD), 1, thirdName);
  await toList(page);
  await closed(page, await open(page, NEW), 1, thirdName);
  expect(await table(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('a Quick workout: the old lift is closed too, and Add set is the new lift\'s', async ({ page }) => {
  const errors = watchErrors(page);
  await quickWith(page, [['lying leg curl', OLD_NAME]]);
  await expect(exerciseView(page, OLD)).toBeVisible();
  await logFirst(page, exerciseView(page, OLD));
  const before = await table(page);
  await replace(page, OLD_NAME, NEW);
  await expect(todo(exerciseView(page, NEW))).toHaveCount(2);
  await exerciseView(page, NEW).getByTestId('add-set').tap();
  await expect(todo(exerciseView(page, NEW))).toHaveCount(3);
  await toList(page);
  await expect(row(page, OLD)).toContainText('1 set');
  await expect(row(page, NEW)).toContainText('3 sets');
  await closed(page, await open(page, OLD), 1, NEW_NAME);
  expect(await table(page)).toEqual(before);
  expect(errors).toEqual([]);
});
