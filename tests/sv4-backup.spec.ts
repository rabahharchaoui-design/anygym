import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { checkCurrent, dbAll, exerciseView, loggedRows, quickWith, watchErrors } from './workout-helpers';

// PLAN SV4 (saving audit item 6): a backup holds every retained edit. A set is logged, then edited
// while the edit's write is held (its journal write refused, so the change waits in the app for Try
// again). Back up, wipe the phone, restore: the edited value is what comes back, once.

const ID = 'kettlebell-goblet-squat';
type Win = Window & { __sv4FailJournal?: boolean };

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'SV4 runs on iPhone 15 and iPhone SE'));

/** WebKit headless may or may not offer navigator.share: take it away so Back up downloads. */
const noShare = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
  });

/** While `__sv4FailJournal` is on, every write to the journal store is refused by IndexedDB. */
const journalSeam = (page: Page) =>
  page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'journal' && (window as Win).__sv4FailJournal) throw new DOMException('injected journal failure', 'UnknownError');
      return put.apply(this, args);
    };
  });
const failJournal = (page: Page, on: boolean) => page.evaluate((v) => void ((window as Win).__sv4FailJournal = v), on);

async function pick53(page: Page) {
  const view = exerciseView(page, ID);
  await view.getByTestId('weight-cell').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  for (const k of ['5', '3']) await sheet.getByRole('button', { name: k, exact: true }).tap();
  await sheet.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(view.getByTestId('weight-cell').first()).toHaveText('53');
}

test('a set edited while its write is held: back up, wipe, restore, and the edited value comes back once', async ({ page }) => {
  const errors = watchErrors(page);
  await noShare(page);
  await journalSeam(page);
  await quickWith(page, [['goblet', 'Kettlebell Goblet Squat']]);
  const view = exerciseView(page, ID);
  await pick53(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const logged = (await dbAll<WorkoutSet>(page, 'sets'))[0]!;
  const reps = logged.reps!;

  // The edit: one more rep, Save while the journal refuses. The change is held, not lost and not saved.
  await loggedRows(view).first().tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await expect(edit).toBeVisible();
  await edit.getByRole('button', { name: 'More reps' }).tap();
  await failJournal(page, true);
  await edit.getByRole('button', { name: 'Save' }).tap();
  await expect(edit.getByTestId('edit-error')).toHaveText('Could not save that. Try again.');
  await page.keyboard.press('Escape');
  await expect(edit).toHaveCount(0);
  expect((await dbAll<WorkoutSet>(page, 'sets')).map((s) => s.reps)).toEqual([reps]);

  // Back up in app (the held change lives in this page), while the write is still refused.
  await page.evaluate(() => void (location.hash = '#/settings'));
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  await expect(page.getByText('Backup saved')).toBeVisible();
  const path = await download.path();
  await failJournal(page, false);
  // The file carries the edit as a change still to save, with its values.
  const file = JSON.parse(readFileSync(path, 'utf8')) as { pendingChanges?: Array<{ mutation?: { setId: string; change?: { reps?: number } } }> };
  expect(file.pendingChanges?.map((e) => [e.mutation?.setId, e.mutation?.change?.reps])).toEqual([[logged.id, reps + 1]]);

  // Wipe the phone: the database and every copy kept in localStorage.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        localStorage.clear();
        const req = indexedDB.deleteDatabase('anygym');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await page.goto('./#/settings');
  await page.reload();
  expect(await dbAll<WorkoutSet>(page, 'sets')).toEqual([]);

  // Restore with Replace everything (asked twice).
  await page.getByTestId('restore-file').setInputFiles(path);
  await expect(page.getByRole('dialog', { name: 'Restore backup' })).toBeVisible();
  const replace = page.getByTestId('restore-replace');
  await replace.tap();
  await expect(replace).toHaveAccessibleName(/^Replace Tap again/);
  await replace.tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();

  // The workout is back in progress with its change pending: Finish asks, Try again saves it.
  await page.getByTestId('tab-today').tap();
  await page.getByRole('button', { name: /^Resume Quick workout/ }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const unsaved = page.getByTestId('unsaved-sheet');
  await expect(unsaved).toBeVisible();
  await unsaved.getByRole('button', { name: 'Try again' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  const sets = await dbAll<WorkoutSet>(page, 'sets');
  expect(sets.map((s) => [s.id, s.reps, s.load?.total])).toEqual([[logged.id, reps + 1, 53]]);

  // And History shows the edited value.
  await page.goto('./#/history');
  await page.getByTestId('history-row').first().tap();
  await expect(page.getByTestId('history-set')).toHaveCount(1);
  await expect(page.getByTestId('history-set').first()).toContainText(String(reps + 1));
  expect(errors.filter((e) => !/injected journal failure/.test(e))).toEqual([]);
});
