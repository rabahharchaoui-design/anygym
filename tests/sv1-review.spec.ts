import { expect, test, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, quickWith, seedFinished } from './workout-helpers';
import { waitOutCloseGuard } from './helpers/touch';

// PLAN SV1, independent review (Dec 4): the reviewer's phone cases that assert behaviour, rewritten to
// the fixed behaviour (the exploratory ones that only printed what they saw are left out).

const SQUAT = 'barbell-back-squat';
type Win = Window & { __sv1Hold?: boolean; __sv1FailSets?: boolean };

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'SV1 review runs on iPhone 15 and iPhone SE'));

/** Squat with a finished workout behind it, so every row starts at 185 lb x 10 (last time). */
async function squat(page: Page) {
  await page.goto('./');
  await seedFinished(page, { [SQUAT]: [{ reps: 10, load: bar185 }, { reps: 10, load: bar185 }, { reps: 10, load: bar185 }] });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, SQUAT);
  await expect(view.getByTestId('set-todo')).toHaveCount(3);
  await navIdle(page);
  return view;
}

/** The workout's own sets (the seeded history left out), in logged order. */
const ownSets = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);

/**
 * Holds every Log set write: a readwrite transaction on the sets store that stays open (one request
 * after another) until `release`. IndexedDB runs overlapping readwrite transactions one at a time, so
 * the app's set write waits behind it. Resolves once the hold is in place.
 */
async function holdWrites(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const w = window as Win;
        w.__sv1Hold = true;
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('sets', 'readwrite');
          const store = tx.objectStore('sets');
          let first = true;
          const spin = () => {
            if (first) (first = false), resolve();
            if (w.__sv1Hold) store.get('sv1-hold').onsuccess = spin;
          };
          spin();
          tx.oncomplete = () => req.result.close();
        };
      }),
  );
}
const release = (page: Page) => page.evaluate(() => void ((window as Win).__sv1Hold = false));

/** From now on the next Log set write is refused by IndexedDB (an injected write failure), once. */
async function failNextSetWrite(page: Page) {
  await page.evaluate(() => {
    const w = window as Win;
    w.__sv1FailSets = true;
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['add']>) {
      if (this.name === 'sets' && w.__sv1FailSets) {
        w.__sv1FailSets = false;
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return add.apply(this, args);
    };
  });
}

test('Finish waits, then the held write fails: no finish screen, the "Set not saved" sheet, Try again saves it once', async ({ page }) => {
  const view = await squat(page);
  await holdWrites(page);
  await checkCurrent(view).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByText('Still saving a set. Finishing once it is saved.')).toBeVisible();
  await failNextSetWrite(page);
  await release(page);
  const sheet = page.getByRole('dialog', { name: 'Set not saved' });
  await expect(sheet).toBeVisible();
  await expect(page).not.toHaveURL(/\/done$/);
  await sheet.getByRole('button', { name: 'Try again' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await ownSets(page)).toHaveLength(1);
});

test('reload with a write held and one queued: every checked row is saved once or still there to save, never both', async ({ page }) => {
  const view = await squat(page);
  await holdWrites(page);
  await checkCurrent(view).tap();
  await view.getByTestId('check').first().tap();
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(2);
  await page.reload();
  const again = exerciseView(page, SQUAT);
  await expect(again.getByTestId('set-todo').first()).toBeVisible();
  const sets = await ownSets(page);
  expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
  await expect.poll(async () => sets.length + (await again.getByTestId('set-todo').count())).toBe(3);
  // Nothing checked is dropped: Finish asks about every row that did not save.
  if (sets.length < 2) {
    await page.getByRole('button', { name: 'Finish', exact: true }).tap();
    await expect(page.getByRole('dialog', { name: 'Set not saved' })).toBeVisible();
  }
});

test('2.0l in the real UI: failed, edited, checked again: the correction is saved, once', async ({ page }) => {
  const view = await squat(page);
  const reps = Number(await view.getByTestId('reps-cell').first().innerText());
  await failNextSetWrite(page);
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  await view.getByTestId('reps-cell').first().tap();
  await view.getByRole('button', { name: 'More reps' }).tap();
  await view.getByRole('button', { name: 'Done', exact: true }).tap();
  await waitOutCloseGuard(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  expect((await ownSets(page)).map((s) => s.reps)).toEqual([reps + 1]);
});

test('offline: two rapid checks still save once each', async ({ page, context }) => {
  const view = await squat(page);
  await context.setOffline(true);
  await checkCurrent(view).tap();
  await view.getByTestId('check').first().tap();
  await expect(loggedRows(view)).toHaveCount(2);
  expect(await ownSets(page)).toHaveLength(2);
  await context.setOffline(false);
});
