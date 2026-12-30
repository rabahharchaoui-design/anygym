// "Discard workout?" left open longer than a deleted set's 5 s Undo: the set's stored delete waits with it,
// so an undone discard, or Keep going, never loses the set. The same behind "Keep the set you deleted?", on
// the workout and on Today. Undo offered again never takes the place of another toast.
import { expect, test, type Page } from './fixtures';
import { waitOutCloseGuard } from './helpers/touch';
import { PAST_UNDO_MS } from './helpers/undo';
import { dbAll, exerciseView, loggedRows, logSets, pagePast, pickExercises, squat, watchErrors } from './workout-helpers';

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
  await olderAndNewer(page);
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

const toastText = (page: Page) => page.locator('[role="status"]:not([data-leaving])').getByTestId('toast-text');
const keepGoing = (page: Page) => discardAsk(page).getByRole('button', { name: 'Keep going' });

test("another exercise removed after the set: Keep going leaves that Undo up, and the set's Undo follows it", async ({ page }) => {
  const errors = watchErrors(page);
  await squat(page);
  const lift = page.url();
  const list = lift.slice(0, lift.lastIndexOf('/'));
  await page.goto(list);
  await pickExercises(page, [['leg press', 'Leg Press']]);
  await page.goto(lift);
  await logAndDelete(page, 1);
  await page.goto(`${list}/leg-press`);
  await exerciseView(page, 'leg-press').getByRole('button', { name: 'More for Leg Press' }).tap();
  await page.getByRole('dialog', { name: 'Leg Press options' }).getByRole('button', { name: /^Remove/ }).tap();
  await expect(toastText(page)).toHaveText(/Leg Press/);
  await finish(page).tap();
  await keepGoing(page).tap();
  await expect(discardAsk(page)).toHaveCount(0);
  await expect(toastText(page)).toHaveText(/Leg Press/);
  await undo(page).tap();
  await expect(page.getByTestId('row-leg-press')).toBeVisible();
  await expect(toastText(page)).toHaveText('Set deleted');
  await undo(page).tap();
  await expect.poll(() => mySets(page)).toBe(1);
  expect(await tombstones(page)).toBe(0);
  expect(errors).toEqual([]);
});

test("a row removed after the set: Keep going leaves its Undo up, the set's Undo follows it, and then the delete is over", async ({ page }) => {
  await squat(page);
  await logAndDelete(page, 1);
  await exerciseView(page, LIFT).getByTestId('set-todo').last().getByTestId('set-type').tap();
  await page.getByRole('dialog', { name: 'Set type' }).getByTestId('remove-set').tap();
  await expect(toastText(page)).toHaveText('Set removed');
  await finish(page).tap();
  await keepGoing(page).tap();
  await expect(discardAsk(page)).toHaveCount(0);
  await expect(toastText(page)).toHaveText('Set removed');
  await expect(toastText(page)).toHaveText('Set deleted', { timeout: PAST_UNDO_MS * 2 });
  expect(await tombstones(page)).toBe(1);
  await expect.poll(() => tombstones(page), { timeout: PAST_UNDO_MS * 2 }).toBe(0);
  await expect(undo(page)).toHaveCount(0);
});

test("a Discard refused after the window: it says why, then the set's Undo is offered", async ({ page }) => {
  await askedPastTheWindow(page);
  // Another copy logs a set in this workout, unannounced to this one.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['sets', 'tombstones'], 'readwrite');
          const all = tx.objectStore('tombstones').getAll();
          all.onsuccess = () => void tx.objectStore('sets').put({ ...all.result[0].set, id: 'theirs', order: 9 });
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(toastText(page)).toHaveText('Could not discard it. It has sets now.');
  expect(await active(page)).toBe(1);
  await expect(toastText(page)).toHaveText('Set deleted', { timeout: PAST_UNDO_MS });
  await undo(page).tap();
  await expect.poll(() => mySets(page)).toBe(2);
  expect(await tombstones(page)).toBe(0);
});

/** One set deleted in an earlier app run and one deleted a moment ago, on the workout. */
async function olderAndNewer(page: Page) {
  await squat(page);
  await logAndDelete(page, 1);
  await page.reload();
  await expect(exerciseView(page, LIFT).getByTestId('set-todo').first()).toBeVisible();
  await logAndDelete(page, 2);
}

for (const how of ['Back', 'Keep it deleted'] as const) {
  test(`the workout's question about an older delete, ${how} after the window: the newer deleted set can still come back`, async ({ page }) => {
    const errors = watchErrors(page);
    await olderAndNewer(page);
    await finish(page).tap();
    await expect(question(page)).toContainText('Keep the set you deleted?');
    await pagePast(page, PAST_UNDO_MS);
    expect(await tombstones(page)).toBe(2);
    if (how === 'Back') {
      await page.evaluate(() => history.back());
      await expect(question(page)).toHaveCount(0);
      await expect(toastText(page)).toHaveText('Set deleted');
      await undo(page).tap();
    } else {
      await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
      await expect(discardAsk(page)).toBeVisible();
      await pagePast(page, PAST_UNDO_MS);
      expect(await tombstones(page)).toBe(1);
      await keepGoing(page).tap();
      await undo(page).tap();
    }
    await expect(loggedRows(exerciseView(page, LIFT))).toHaveCount(1);
    expect(await mySets(page)).toBe(1);
    expect(await tombstones(page)).toBe(how === 'Back' ? 1 : 0);
    expect(errors).toEqual([]);
  });
}

test('the app closed with "Discard workout?" still open: the deleted set is asked about, as after any restart before its Undo was over', async ({ page }) => {
  await askedPastTheWindow(page);
  await page.reload();
  await expect(exerciseView(page, LIFT).getByTestId('set-todo').first()).toBeVisible();
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toBe(1);
});

for (const where of ['workout', 'Today'] as const) {
  test(`the ${where} screen left with its question open: the held delete still ends`, async ({ page }) => {
    if (where === 'workout') await askedPastTheWindow(page);
    else {
      await olderAndNewer(page);
      await page.goto('./#/');
      await card(page).tap();
      await expect(question(page)).toBeVisible();
      await pagePast(page, PAST_UNDO_MS);
      expect(await tombstones(page)).toBe(2);
    }
    await page.evaluate(() => void ((window as unknown as { __same?: boolean }).__same = true));
    await page.goto(where === 'workout' ? './#/' : './#/progress');
    expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same), 'the same app run').toBe(true);
    // Only the older one, which never ends without an answer, is left. (Leaving is "keep going": up to two toasts' time.)
    await expect.poll(() => tombstones(page), { timeout: PAST_UNDO_MS * 4 }).toBe(where === 'workout' ? 0 : 1);
  });
}
