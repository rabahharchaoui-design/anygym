// What the second review of the "Keep the set you deleted?" fix left: Back right after a question opened, and
// the set brought back in another open copy of the app while this one still asks. And a Finish
// or Discard inside a deleted set's own Undo window.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { waitOutCloseGuard } from './helpers/touch';
import { dbAll, exerciseView, loggedRows, logSets, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
type S = { id: string; endedAt?: number };
const active = async (page: Page) => (await dbAll<S>(page, 'sessions')).filter((s) => s.endedAt === undefined);
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const discardAsk = (page: Page) => page.getByRole('dialog', { name: 'Discard workout?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const card = (page: Page) => page.getByTestId('discard-empty');

/** One set (or `n`) logged and deleted, still inside its Undo window. */
async function logAndDelete(page: Page, n = 1) {
  const view = await squat(page);
  await logSets(page, view, n);
  for (let left = n; left > 0; left--) {
    await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
    await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
    await expect(loggedRows(view)).toHaveCount(left - 1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await expect.poll(async () => (await dbAll(page, 'tombstones')).length).toBe(n);
}
/** The app is closed inside the window and opened again on the workout. */
async function reopened(page: Page) {
  await page.reload();
  await expect(exerciseView(page, 'barbell-back-squat').getByTestId('set-todo').first()).toBeVisible();
}
async function today(page: Page) {
  await page.goto('about:blank');
  await page.goto('./');
  await expect(card(page)).toBeVisible();
}

/** The next dialog that opens gets a Back in the same moment, well inside the opening guard. */
const backAsItOpens = (page: Page) =>
  page.evaluate(() => {
    const seen = new MutationObserver(() => {
      if (!document.querySelector('[role="dialog"]')) return;
      seen.disconnect();
      window.addEventListener('popstate', () => void ((window as unknown as { __backed?: boolean }).__backed = true), { once: true });
      history.back();
    });
    seen.observe(document.body, { childList: true, subtree: true });
  });

for (const where of ['Today', 'Finish', 'Discard workout?'] as const) {
  test(`${where}: Back right as the question opens closes it, and the next Back is the screen's own`, async ({ page }) => {
    const errors = watchErrors(page);
    if (where === 'Discard workout?') await squat(page);
    else {
      await logAndDelete(page);
      await reopened(page);
    }
    if (where === 'Today') await today(page);
    const sheet = where === 'Discard workout?' ? discardAsk(page) : question(page);
    const button = where === 'Today' ? card(page) : finish(page);
    const url = page.url();
    await backAsItOpens(page);
    await button.tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __backed?: boolean }).__backed)).toBe(true); // it opened, and Back landed
    await waitOutCloseGuard(page);
    await expect(sheet).toHaveCount(0);
    expect(page.url()).toBe(url);
    expect(await active(page)).toHaveLength(1);
    // Its history step was its own: the question opens again, and one Back closes it again.
    await button.tap();
    await expect(sheet).toBeVisible();
    await waitOutCloseGuard(page);
    await page.evaluate(() => history.back());
    await expect(sheet).toHaveCount(0);
    expect(page.url()).toBe(url);
    expect(errors).toEqual([]);
  });
}

/** Both copies of the app on Today's question. */
async function bothAsked(page: Page, b: Page) {
  await logAndDelete(page);
  await reopened(page);
  for (const p of [page, b]) {
    await today(p);
    await card(p).tap();
    await expect(question(p)).toBeVisible();
    await waitOutCloseGuard(p);
  }
}
const mySets = async (page: Page) => (await dbAll<{ id: string }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-'));

/** The other copy's Bring it back for the first `n` sets, written behind the app's back: no change is announced to this one. */
const backElsewhere = (page: Page, n = 1) =>
  page.evaluate(
    (n) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['sets', 'tombstones', 'kv'], 'readwrite');
          const all = tx.objectStore('tombstones').getAll();
          all.onsuccess = () => {
            for (const t of all.result.slice(0, n)) {
              tx.objectStore('sets').put(t.set);
              tx.objectStore('kv').put({ key: `anygym-restored:${t.sessionId}:${t.id}`, value: t.token, at: Date.now() });
              tx.objectStore('tombstones').delete(t.id);
            }
          };
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    n,
  );

for (const where of ['Today', 'Finish'] as const) {
  test(`${where}: the set is brought back in another copy while this one asks: the question goes, the set stays`, async ({ page, context }) => {
    const errors = watchErrors(page);
    const b = await context.newPage();
    await bothAsked(page, b);
    if (where === 'Finish') {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Resume' }).tap();
      await finish(page).tap();
      await expect(question(page)).toBeVisible();
    }
    await question(b).getByRole('button', { name: 'Bring it back' }).tap();
    await expect(question(b)).toHaveCount(0);
    await expect.poll(async () => (await mySets(b)).length).toBe(1);
    await page.bringToFront();
    await expect(question(page)).toHaveCount(0);
    if (where === 'Today') await expect(card(page)).toHaveCount(0);
    expect(await mySets(page)).toHaveLength(1);
    expect(await active(page)).toHaveLength(1);
    // Finish then has nothing left to ask about the set.
    if (where === 'Finish') {
      await waitOutCloseGuard(page);
      await finish(page).tap();
      await page.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();
      await expect(page).toHaveURL(/\/done$/);
      expect(await mySets(page)).toHaveLength(1);
    }
    expect(errors).toEqual([]);
  });

  test(`${where}: Keep it deleted, tapped before this copy knows the set is back, removes nothing and says so`, async ({ page }) => {
    await logAndDelete(page);
    await reopened(page);
    if (where === 'Today') await today(page);
    await (where === 'Today' ? card(page) : finish(page)).tap();
    await expect(question(page)).toBeVisible();
    await waitOutCloseGuard(page);
    await backElsewhere(page);
    await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
    await expect(page.getByText('Could not keep that set deleted')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    expect(await mySets(page)).toHaveLength(1);
    expect(await active(page)).toHaveLength(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  for (const [n, words] of [[1, 'Could not keep 1 set deleted'], [2, 'Could not keep 2 sets deleted']] as const) {
    test(`${where}: two sets asked about, ${n} already back: the notice counts only what is not kept deleted`, async ({ page }) => {
      await logAndDelete(page, 2);
      await reopened(page);
      if (where === 'Today') await today(page);
      await (where === 'Today' ? card(page) : finish(page)).tap();
      await expect(question(page)).toContainText('Keep the 2 sets you deleted?');
      await waitOutCloseGuard(page);
      await backElsewhere(page, n);
      await question(page).getByRole('button', { name: 'Keep them deleted' }).tap();
      await expect(page.getByText(words, { exact: true })).toBeVisible();
      expect(await mySets(page)).toHaveLength(n);
      expect(await dbAll(page, 'tombstones')).toHaveLength(0);
      expect(await active(page)).toHaveLength(1);
    });
  }
}

for (const where of ['Finish', 'Today'] as const) {
  test(`${where}: the only set deleted a moment ago: the workout is never thrown away without Undo, and the set is asked about after it`, async ({ page }) => {
    const errors = watchErrors(page);
    await logAndDelete(page);
    // Inside the 5 s Undo window, in the same app run.
    if (where === 'Finish') {
      await finish(page).tap();
      await expect(discardAsk(page)).toBeVisible();
      expect(await active(page)).toHaveLength(1);
      await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
    } else {
      await page.goto('./#/');
      await card(page).tap();
    }
    await expect(page.getByText('Empty workout discarded')).toBeVisible();
    expect(await active(page)).toHaveLength(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).tap();
    await expect(card(page)).toBeVisible();
    // The delete's own 5 s are over: its record still waits for an answer.
    await page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), UNDO_MS + 500);
    expect(await dbAll(page, 'tombstones')).toHaveLength(1);
    await page.getByRole('button', { name: 'Resume' }).tap();
    await finish(page).tap();
    await expect(question(page)).toContainText('Keep the set you deleted?');
    await expect(question(page)).not.toContainText('may have closed'); // it never did
    await waitOutCloseGuard(page);
    await question(page).getByRole('button', { name: 'Bring it back' }).tap();
    await expect(page).toHaveURL(/\/done$/);
    expect(await mySets(page)).toHaveLength(1);
    expect(errors).toEqual([]);
  });
}

test('Finish: Keep going on Discard workout? keeps the workout and the deleted set can still be undone', async ({ page }) => {
  await logAndDelete(page);
  await finish(page).tap();
  await discardAsk(page).getByRole('button', { name: 'Keep going' }).tap();
  await expect(discardAsk(page)).toHaveCount(0);
  expect(await active(page)).toHaveLength(1);
  await waitOutCloseGuard(page);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(loggedRows(exerciseView(page, 'barbell-back-squat'))).toHaveCount(1);
  expect(await mySets(page)).toHaveLength(1);
});
