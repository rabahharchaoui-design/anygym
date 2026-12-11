import { expect, test, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, quickWith, seedFinished, usePlan, watchErrors } from './workout-helpers';

// PLAN SV5: three saving bugs next to the protected set saving code.
// (A1) Finish counts a submitted row as saved only when the set saved under its id holds what it
// submitted; (A2) a set put back by Undo never shares its order; (B) a late save of an earlier set
// keeps the rest timer of the later one; (C) a failed "shorten to N min" opens the full workout and
// says so. Deterministic, no sleeps: failures are refused IndexedDB calls the test injects.

const SQUAT = 'barbell-back-squat';
type Win = Window & { __sv5FailSets?: boolean };

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'SV5 runs on iPhone 15 and iPhone SE'));

const sessionIdOf = (page: Page) => /#\/workout\/([\w-]+)/.exec(page.url())![1]!;
const ownSets = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);
const editSheet = (page: Page) => page.getByRole('dialog', { name: 'Edit set' });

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

/** The next Log set write is refused by IndexedDB (an injected write failure), once. */
async function failNextSetWrite(page: Page) {
  await page.evaluate(() => {
    const w = window as Win;
    w.__sv5FailSets = true;
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['add']>) {
      if (this.name === 'sets' && w.__sv5FailSets) {
        w.__sv5FailSets = false;
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return add.apply(this, args);
    };
  });
}

test('(A1) two pages: a row submitted in one page with other values than the set saved under its id refuses Finish; nothing is lost or doubled', async ({ page, context }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  // Page A logs row 1 (185 lb).
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const [saved] = await ownSets(page);
  const sessionId = sessionIdOf(page);
  // Page B, on the same workout, holds a submitted 135 lb for that same row id, only in the drafts'
  // durable mirror (its journal write and its localStorage copy never happened: a tab cut short).
  const other = await context.newPage();
  await other.goto(page.url());
  const otherView = exerciseView(other, SQUAT);
  await expect(loggedRows(otherView)).toHaveCount(1);
  await navIdle(other);
  await other.evaluate(
    ({ sessionId, id, load, reps }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readwrite');
          const kv = tx.objectStore('kv');
          const got = kv.get('anygym-drafts');
          got.onsuccess = () => {
            const store = JSON.parse((got.result as { value?: string } | undefined)?.value ?? '{}') as Record<string, Record<string, unknown>>;
            const lighter = { ...load, total: 135, perSide: [45] };
            store[sessionId] = { ...(store[sessionId] ?? {}), ['barbell-back-squat@0']: { id, load: lighter, reps, type: 'normal', rev: 1, submitted: 1, sent: { load: lighter, reps, type: 'normal', at: Date.now() } } };
            kv.put({ key: 'anygym-drafts', value: JSON.stringify(store), at: Date.now() + 60_000 });
          };
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    { sessionId, id: saved!.id, load: saved!.load as Record<string, unknown>, reps: saved!.reps! },
  );
  // Finish in B: refused with the unsaved set sheet; the workout stays open, nothing changed.
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  // Sets are left, so Finish asks first (PLAN M19a).
  const ask = other.getByRole('dialog', { name: 'Finish anyway?' });
  await ask.getByRole('button', { name: 'Finish anyway' }).tap();
  const unsaved = other.getByTestId('unsaved-sheet');
  await expect(unsaved).toHaveCount(1);
  await expect(unsaved).toBeVisible();
  await expect(other).not.toHaveURL(/\/done$/);
  const open = async () => (await dbAll<{ id: string; endedAt?: number }>(other, 'sessions')).filter((s) => s.id === sessionId).map((s) => s.endedAt);
  expect(await open()).toEqual([undefined]);
  // Try again: the submitted row is not this page's to retry, so Finish still refuses; nothing ends.
  await unsaved.getByRole('button', { name: 'Try again' }).tap();
  // The sheet closes and opens again (the closing copy may still be leaving).
  await expect(unsaved.last()).toBeVisible();
  await expect(unsaved).toHaveCount(1);
  await expect(other).not.toHaveURL(/\/done$/);
  expect(await open()).toEqual([undefined]);
  // B opens again: its submitted 135 comes back from the durable copy as the next row (SV2: other
  // input than the saved set is kept, never lost), the lifter logs it, and Finish saves both.
  await other.reload();
  await expect(loggedRows(otherView)).toHaveCount(1);
  await expect(otherView.getByTestId('weight-cell').first()).toHaveText('135');
  await checkCurrent(otherView).tap();
  await expect(loggedRows(otherView)).toHaveCount(2);
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await ask.getByRole('button', { name: 'Finish anyway' }).tap();
  await expect(other).toHaveURL(/\/done$/);
  await other.reload();
  const sets = await ownSets(other);
  expect(sets.map((s) => s.load?.total)).toEqual([185, 135]);
  expect(new Set(sets.map((s) => s.id)).size).toBe(2);
  expect(sets[0]!.id).toBe(saved!.id);
  await other.close();
  expect(errors).toEqual([]);
});

test('(A2) delete a set, log another, Undo: every order unique and the list stable after a reload', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await navIdle(page);
  await view.getByTestId('check').first().tap();
  await expect(loggedRows(view)).toHaveCount(2);
  const before = await ownSets(page);
  await loggedRows(view).first().getByRole('button', { name: /Edit$/ }).tap();
  await editSheet(page).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(loggedRows(view)).toHaveCount(3);
  const after = await ownSets(page);
  expect(new Set(after.map((s) => s.order)).size).toBe(3);
  // The set put back keeps its own order (first), the others keep theirs.
  expect(after[0]!.id).toBe(before[0]!.id);
  expect(after.find((s) => s.id === before[1]!.id)?.order).toBe(before[1]!.order);
  // The rows as listed (a "New best" mark may be added once records are read again: not the order).
  const shown = async () => (await loggedRows(view).allTextContents()).map((t) => t.replace('New best', '')).join('|');
  const list = await shown();
  await page.reload();
  await expect(loggedRows(view)).toHaveCount(3);
  expect(await shown()).toBe(list);
  expect((await ownSets(page)).map((s) => [s.id, s.order])).toEqual(after.map((s) => [s.id, s.order]));
  expect(errors).toEqual([]);
});

test('(B) set 1 saves late (Try again after set 2 landed): the rest timer and chip still belong to set 2', async ({ page }) => {
  const view = await squat(page);
  await failNextSetWrite(page);
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  // Set 2 is checked and saved; its rest starts.
  await view.getByTestId('check').nth(1).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const rest = () => page.evaluate(() => localStorage.getItem('anygym-rest'));
  await expect.poll(rest).not.toBeNull();
  const set2Rest = await rest();
  // Set 1's write lands now, after set 2's: it is saved, and the rest and chip stay set 2's.
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  expect(await rest()).toBe(set2Rest);
  await expect(page.getByText(/^Nice\./)).toHaveCount(0);
  expect((await ownSets(page)).length).toBe(2);
});

test('(C) a failed "shorten to 20 min" write: the full workout opens and says it could not be shortened', async ({ page }) => {
  await usePlan(page);
  await page.getByTestId('day-card-time').tap();
  const sheet = page.getByRole('dialog', { name: 'How much time today?' });
  await sheet.getByRole('radio', { name: '20', exact: true }).tap();
  await sheet.getByRole('button', { name: 'Apply to this workout' }).tap();
  await expect(page.getByTestId('day-card-fits')).toHaveText('Shortened to fit 20 min');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
      if (this.name === 'sessions' && (a[0] as { trim?: unknown } | null)?.trim) throw new DOMException('injected trim write failure', 'UnknownError');
      return put.apply(this, a);
    } as typeof put;
  });
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await expect(page.getByText('Could not shorten this workout.')).toBeVisible();
  // The whole day: no trim stored, and the session keeps every exercise of the plan's day.
  const [s] = (await dbAll<{ trim?: unknown; endedAt?: number; exerciseIds?: string[] }>(page, 'sessions')).filter((x) => x.endedAt === undefined);
  expect(s!.trim).toBeUndefined();
  expect(s!.exerciseIds!.length).toBeGreaterThan(0);
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect(page.getByText(/Shortened to fit/)).toHaveCount(0);
  // Try again is the workout's own time sheet.
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect(page.getByRole('dialog', { name: 'How much time today?' })).toBeVisible();
  // The message is shown once: a reload of the workout does not say it again.
  await page.reload();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect(page.getByText('Could not shorten this workout.')).toHaveCount(0);
});
