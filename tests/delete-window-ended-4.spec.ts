// GitHub issue #4: a set deleted and not undone, with the app open past the Undo window, is over for good:
// after a reload Finish asks nothing. An app closed inside the window still asks (PLAN 2.0e), and the
// question never claims more than the app knows.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { blockStore, unblockStore } from './helpers/idb';
import { holdClock } from './helpers/run';
import { dbAll, exerciseView, loggedRows, logSets, squat } from './workout-helpers';

const SQUAT = 'barbell-back-squat';
const mySets = async (page: Page) => (await dbAll<{ id: string }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-'));
const tombstones = async (page: Page) => (await dbAll(page, 'tombstones')).length;
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });

/**
 * Two squat sets logged, then the page's clock is held and the second set deleted. As on a phone, the delete
 * lands a moment after the tap (here 50 ms, by hand), so its stored end is that much later than the tap's.
 */
async function twoSetsOneDeleted(page: Page) {
  const view = await squat(page);
  await logSets(page, view, 2);
  await expect.poll(async () => (await mySets(page)).length).toBe(2);
  await page.clock.install();
  await holdClock(page);
  await deleteSecond(page);
}
async function deleteSecond(page: Page) {
  const view = exerciseView(page, SQUAT);
  await loggedRows(view).nth(1).getByRole('button', { name: /Edit$/ }).tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await expect(edit).toBeVisible();
  await page.clock.runFor(1000);
  await blockStore(page, 'journal');
  await edit.getByRole('button', { name: 'Delete set' }).tap();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeVisible();
  await page.clock.runFor(50);
  await unblockStore(page);
  await expect.poll(async () => (await mySets(page)).length).toBe(1);
  await expect.poll(() => tombstones(page)).toBe(1);
}

test('deleted, not undone, app open past the window: a reload and Finish ask nothing and save 1 set @matrix', async ({ page }) => {
  await twoSetsOneDeleted(page);
  await page.clock.runFor(UNDO_MS + 1000);
  await expect.poll(() => tombstones(page), { message: 'the ended delete is cleared for good' }).toBe(0);
  await page.clock.resume();
  await page.reload();
  await expect(loggedRows(exerciseView(page, SQUAT))).toHaveCount(1);
  await finish(page).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('closed inside the window: Finish still asks, in words it can stand behind, and brings the set back', async ({ page }) => {
  await twoSetsOneDeleted(page);
  await page.clock.runFor(UNDO_MS / 5);
  await page.clock.resume();
  await page.reload();
  await expect(loggedRows(exerciseView(page, SQUAT))).toHaveCount(1);
  await finish(page).tap();
  await expect(question(page)).toBeVisible();
  await expect(question(page)).toContainText('The app may have closed before you could tap Undo.');
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(2);
});

test('the clear fails once: it is tried again while the app is open', async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (...args) {
      const w = window as unknown as { __failClear?: boolean; __clearFailed?: number };
      if (this.name === 'tombstones' && w.__failClear) {
        w.__clearFailed = (w.__clearFailed ?? 0) + 1;
        throw new DOMException('injected clear failure', 'UnknownError');
      }
      return original.apply(this, args);
    };
  });
  await twoSetsOneDeleted(page);
  await page.evaluate(() => void ((window as unknown as { __failClear: boolean }).__failClear = true));
  await page.clock.runFor(UNDO_MS);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __clearFailed?: number }).__clearFailed ?? 0)).toBeGreaterThan(0);
  expect(await tombstones(page)).toBe(1);
  await page.evaluate(() => void ((window as unknown as { __failClear: boolean }).__failClear = false));
  await page.clock.runFor(UNDO_MS + 1000);
  await expect.poll(() => tombstones(page)).toBe(0);
  expect(await mySets(page)).toHaveLength(1);
});

/** Another open copy of the app saw the window end: it removes the stored delete, exactly as the app does. */
const clearedElsewhere = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('tombstones', 'readwrite');
          tx.objectStore('tombstones').clear();
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
  );

test('another copy settles the delete while this one asks: Bring it back says too late, then Finish saves 1 set', async ({ page }) => {
  await twoSetsOneDeleted(page);
  await page.clock.resume();
  await page.reload();
  await expect(loggedRows(exerciseView(page, SQUAT))).toHaveCount(1);
  await finish(page).tap();
  await expect(question(page)).toBeVisible();
  await clearedElsewhere(page);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page.getByText('Too late to undo')).toBeVisible();
  await expect(page).not.toHaveURL(/\/done$/);
  await finish(page).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('minimized past the window and opened again without a restart: nothing is asked', async ({ page }) => {
  await twoSetsOneDeleted(page);
  await page.clock.runFor(UNDO_MS + 1000);
  await page.clock.resume();
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Resume' }).tap();
  await finish(page).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});
