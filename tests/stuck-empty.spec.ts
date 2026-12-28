// A workout whose only sets were deleted before a restart can always be ended: Finish and Today's Discard
// first ask about the deleted set ("Keep the set you deleted?"), then the empty workout discards. Never
// "Could not discard it. It has sets now." for a workout with no sets.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { holdClock } from './helpers/run';
import { doubleTap, waitOutCloseGuard } from './helpers/touch';
import { dbAll, exerciseView, loggedRows, logSets, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
const SQUAT = 'barbell-back-squat';
const mySets = async (page: Page) => (await dbAll<{ id: string }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-'));
const active = async (page: Page) => (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
const tombstones = async (page: Page) => (await dbAll(page, 'tombstones')).length;
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const discardAsk = (page: Page) => page.getByRole('dialog', { name: 'Discard workout?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const falseWords = (page: Page) => page.getByText('It has sets now');

/** `log` squat sets, then the last `del` of them deleted with Edit set. The page's clock is held, so no Undo window ends. */
async function logThenDelete(page: Page, log: number, del: number) {
  const view = await squat(page);
  await logSets(page, view, log);
  await expect.poll(async () => (await mySets(page)).length).toBe(log);
  await page.clock.install();
  await holdClock(page);
  for (let left = log; left > log - del; left--) {
    await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
    const edit = page.getByRole('dialog', { name: 'Edit set' });
    await expect(edit).toBeVisible();
    await page.clock.runFor(1000);
    await edit.getByRole('button', { name: 'Delete set' }).tap();
    await expect(loggedRows(view)).toHaveCount(left - 1);
    await page.clock.runFor(100);
    await expect(edit).toHaveCount(0);
  }
  await expect.poll(async () => (await mySets(page)).length).toBe(log - del);
}
/** The app is closed inside the Undo window and opened again on the workout. */
async function restartInWindow(page: Page, dels: number) {
  await expect.poll(() => tombstones(page)).toBe(dels);
  await page.clock.resume();
  await page.reload();
  // Its rows are read: before that Finish only says "Still loading".
  await expect(exerciseView(page, SQUAT).getByTestId('set-todo').first()).toBeVisible();
}
async function toToday(page: Page) {
  await page.goto('about:blank');
  await page.goto('./');
  await expect(page.getByTestId('discard-empty')).toBeVisible();
}

test('Finish: asked about the deleted set, Keep it deleted, then Discard workout? discards, and Undo brings it back', async ({ page }) => {
  const errors = watchErrors(page);
  await logThenDelete(page, 1, 1);
  await restartInWindow(page, 1);
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(discardAsk(page)).toBeVisible();
  await expect(question(page)).toHaveCount(0);
  expect(await active(page)).toHaveLength(1);
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  await expect(falseWords(page)).toHaveCount(0);
  expect(await active(page)).toHaveLength(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(page.getByTestId('discard-empty')).toBeVisible();
  expect(await active(page)).toHaveLength(1);
  expect(await mySets(page)).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Finish: Bring it back saves the workout with the set', async ({ page }) => {
  await logThenDelete(page, 1, 1);
  await restartInWindow(page, 1);
  await finish(page).tap();
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('Finish: two deleted sets, a double tap on Keep them deleted answers one question, not two', async ({ page }) => {
  await logThenDelete(page, 2, 2);
  await restartInWindow(page, 2);
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the 2 sets you deleted?');
  await waitOutCloseGuard(page);
  await doubleTap(page, question(page).getByRole('button', { name: 'Keep them deleted' }));
  await expect(discardAsk(page)).toBeVisible();
  await waitOutCloseGuard(page);
  await expect(discardAsk(page)).toBeVisible();
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  expect(await active(page)).toHaveLength(0);
});

test('Finish: a set removed together with its row (Remove set) is asked about and discards the same way', async ({ page }) => {
  const view = await squat(page);
  await logSets(page, view, 1);
  await page.clock.install();
  await holdClock(page);
  await loggedRows(view).first().getByTestId('set-type').tap();
  await page.clock.runFor(1000);
  await page.getByRole('dialog', { name: 'Set type' }).getByTestId('remove-set').tap();
  await page.clock.runFor(1000);
  await expect(loggedRows(view)).toHaveCount(0);
  await restartInWindow(page, 1);
  await expect(view.getByTestId('set-todo')).toHaveCount(2);
  await finish(page).tap();
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  expect(await active(page)).toHaveLength(0);
});

test('one live set and one deleted: Keep it deleted finishes with the live set, as before', async ({ page }) => {
  await logThenDelete(page, 2, 1);
  await restartInWindow(page, 1);
  await finish(page).tap();
  await page.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();
  await expect(question(page)).toBeVisible();
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('the window ended with the app open, then a restart: nothing to ask about the set, Discard works', async ({ page }) => {
  await logThenDelete(page, 1, 1);
  await page.clock.runFor(UNDO_MS + 1000);
  await expect.poll(() => tombstones(page)).toBe(0);
  await restartInWindow(page, 0);
  await finish(page).tap();
  await expect(discardAsk(page)).toBeVisible();
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  await expect(falseWords(page)).toHaveCount(0);
  expect(await active(page)).toHaveLength(0);
});

test('Today: Discard asks about the deleted set, Keep it deleted discards with Undo', async ({ page }) => {
  const errors = watchErrors(page);
  await logThenDelete(page, 1, 1);
  await restartInWindow(page, 1);
  await toToday(page);
  await page.getByTestId('discard-empty').tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await expect(falseWords(page)).toHaveCount(0);
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  expect(await active(page)).toHaveLength(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(page.getByTestId('discard-empty')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Today: Bring it back puts the set back and the workout goes on', async ({ page }) => {
  await logThenDelete(page, 1, 1);
  await restartInWindow(page, 1);
  await toToday(page);
  await page.getByTestId('discard-empty').tap();
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page.getByTestId('discard-empty')).toHaveCount(0);
  await expect(question(page)).toHaveCount(0);
  expect(await mySets(page)).toHaveLength(1);
  await page.getByRole('button', { name: 'Resume' }).tap();
  await expect(finish(page)).toBeVisible();
  await page.goto(`./#/workout/${(await active(page))[0]!.id}/${SQUAT}`);
  await expect(loggedRows(exerciseView(page, SQUAT))).toHaveCount(1);
});

test('Today: deleted a moment ago in the same app run, Discard just works', async ({ page }) => {
  await logThenDelete(page, 1, 1);
  await page.clock.resume();
  await page.goto('./#/');
  await page.getByTestId('discard-empty').tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  await expect(falseWords(page)).toHaveCount(0);
  expect(await active(page)).toHaveLength(0);
});
