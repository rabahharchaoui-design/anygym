import { expect, test } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { checkCurrent, dbAll, loggedRows, squat, watchErrors } from './workout-helpers';

// TF1 (bughunt 1223-1229 #2): the app is killed after a Log's journal entry is stored and before its
// set is written. What such a kill leaves is made without sleeps: the set's IndexedDB add is refused
// once (so the journal entry and the submitted row stay, no set), then the page reloads (memory and
// the log queue are gone). A held write cannot be used: the app's own reads queue behind it and hold
// the journal back too. On return the set is never shown as saved and the person is told once, in
// the words of a failed Log; Try again saves exactly what was checked.

test.beforeEach(() => test.skip(test.info().project.name !== 'iPhone 15', 'TF1 kill runs on iPhone 15'));

const ownSets = async (page: Parameters<typeof squat>[0]) => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => !s.id.startsWith('seed-'));

test('a Log killed between its journal and its set write: on return it is not shown as saved and says so once', async ({ page }) => {
  const errors = watchErrors(page);
  let view = await squat(page);
  const reps = Number((await view.getByTestId('reps-cell').first().textContent()) ?? '');
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    let fail = true;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['add']>) {
      if (this.name === 'sets' && fail) {
        fail = false;
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return add.apply(this, args);
    };
  });
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  expect(await dbAll(page, 'journal')).toHaveLength(1);
  expect(await ownSets(page)).toHaveLength(0);

  await page.reload(); // the kill
  view = page.getByTestId('exercise-barbell-back-squat');
  await expect(view.getByTestId('set-todo')).toHaveCount(3);
  await expect(page.getByText('Could not save that set')).toHaveCount(1);
  await expect(loggedRows(view)).toHaveCount(0);
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(0);
  expect(await ownSets(page)).toHaveLength(0);

  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(view.getByTestId('set-todo')).toHaveCount(2);
  const sets = await ownSets(page);
  expect(sets.map((s) => [s.reps, s.load?.total])).toEqual([[reps, 185]]);

  // Saved now: a later return says nothing.
  await page.reload();
  await expect(page.getByTestId('exercise-barbell-back-squat').getByTestId('set-todo')).toHaveCount(2);
  await expect(page.getByText('Could not save that set')).toHaveCount(0);
  expect(await ownSets(page)).toHaveLength(1);
  expect(errors).toEqual([]);
});
