// "Discard workout?" left open longer than a deleted set's 5 s Undo: the set's stored delete waits with it,
// so an undone discard, or Keep going, never loses the set. The same behind Today's "Keep the set you deleted?".
import { expect, test, type Page } from './fixtures';
import { waitOutCloseGuard } from './helpers/touch';
import { PAST_UNDO_MS } from './helpers/undo';
import { dbAll, exerciseView, loggedRows, logSets, pagePast, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
const LIFT = 'barbell-back-squat';
const mySets = async (page: Page) => (await dbAll<{ id: string }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).length;
const tombstones = async (page: Page) => (await dbAll(page, 'tombstones')).length;
const active = async (page: Page) => (await dbAll<{ endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined).length;
const discardAsk = (page: Page) => page.getByRole('dialog', { name: 'Discard workout?' });
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true });
const card = (page: Page) => page.getByTestId('discard-empty');

/** Logs one more set and deletes it: `stored` deletes are stored then. */
async function logAndDelete(page: Page, stored: number) {
  const view = exerciseView(page, LIFT);
  await logSets(page, view, 1);
  await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(0);
  await expect.poll(() => tombstones(page)).toBe(stored);
}

/** The only set deleted, Finish tapped at once, and the question left open past the set's own window. */
async function askedPastTheWindow(page: Page) {
  await squat(page);
  await logAndDelete(page, 1);
  await finish(page).tap();
  await expect(discardAsk(page)).toBeVisible();
  await pagePast(page, PAST_UNDO_MS);
  await expect(undo(page)).toHaveCount(0);
  expect(await tombstones(page)).toBe(1);
}

/** Undo of the discard, then Finish: the deleted set is asked about. */
async function undoneAndAsked(page: Page) {
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  expect(await active(page)).toBe(0);
  await undo(page).tap();
  await expect(card(page)).toBeVisible();
  expect(await active(page)).toBe(1);
  await page.getByRole('button', { name: 'Resume' }).tap();
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await waitOutCloseGuard(page);
}

for (const answer of ['Bring it back', 'Keep it deleted'] as const) {
  test(`discarded after the window, then undone: the set is asked about, ${answer}`, async ({ page }) => {
    const errors = watchErrors(page);
    await askedPastTheWindow(page);
    await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
    await undoneAndAsked(page);
    await question(page).getByRole('button', { name: answer }).tap();
    if (answer === 'Bring it back') {
      await expect(page).toHaveURL(/\/done$/);
      expect(await mySets(page)).toBe(1);
    } else {
      // Nothing is left in it: the workout's own question, and the set stays deleted.
      await expect(discardAsk(page)).toBeVisible();
      expect(await mySets(page)).toBe(0);
      expect(await tombstones(page)).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}

for (const how of ['Keep going', 'Back', 'the scrim'] as const) {
  test(`${how} after the window: the set's Undo is offered again and brings it back`, async ({ page }) => {
    const errors = watchErrors(page);
    await askedPastTheWindow(page);
    if (how === 'Keep going') await discardAsk(page).getByRole('button', { name: 'Keep going' }).tap();
    else if (how === 'Back') await page.evaluate(() => history.back());
    else await page.touchscreen.tap(20, 90);
    await expect(discardAsk(page)).toHaveCount(0);
    await expect(page.getByText('Set deleted')).toBeVisible();
    await undo(page).tap();
    await expect(loggedRows(exerciseView(page, LIFT))).toHaveCount(1);
    expect(await mySets(page)).toBe(1);
    expect(await tombstones(page)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('Keep going and no Undo: the set stays deleted once its new window is over, with nothing left to ask', async ({ page }) => {
  await askedPastTheWindow(page);
  await discardAsk(page).getByRole('button', { name: 'Keep going' }).tap();
  await expect(undo(page)).toBeVisible();
  await expect.poll(() => tombstones(page), { timeout: PAST_UNDO_MS * 2 }).toBe(0);
  await expect(undo(page)).toHaveCount(0);
  expect(await mySets(page)).toBe(0);
  await finish(page).tap();
  await expect(discardAsk(page)).toBeVisible();
});

test("an exercise removed with its set: Keep going after the window offers that exercise's own Undo", async ({ page }) => {
  await squat(page);
  const view = exerciseView(page, LIFT);
  await logSets(page, view, 1);
  await view.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await page.getByRole('dialog', { name: 'Barbell Back Squat options' }).getByRole('button', { name: /^Remove/ }).tap();
  await expect.poll(() => tombstones(page)).toBe(1);
  await finish(page).tap();
  await expect(discardAsk(page)).toBeVisible();
  await pagePast(page, PAST_UNDO_MS + 1000);
  await discardAsk(page).getByRole('button', { name: 'Keep going' }).tap();
  await expect(page.getByTestId('toast-text')).toContainText('Removed');
  await undo(page).tap();
  await expect.poll(() => mySets(page)).toBe(1);
  expect(await tombstones(page)).toBe(0);
});

test("Today's question about an older delete: a set deleted a moment ago waits behind it too", async ({ page }) => {
  const errors = watchErrors(page);
  await squat(page);
  await logAndDelete(page, 1);
  await page.reload(); // the first delete is now one from an earlier app run
  await expect(exerciseView(page, LIFT).getByTestId('set-todo').first()).toBeVisible();
  await logAndDelete(page, 2);
  await page.goto('./#/');
  await card(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await pagePast(page, PAST_UNDO_MS);
  expect(await tombstones(page)).toBe(2);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await undoneAndAsked(page);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toBe(1);
  expect(errors).toEqual([]);
});
