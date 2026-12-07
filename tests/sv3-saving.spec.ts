import { expect, test, type Locator, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { checkCurrent, dbAll, dbPut, exerciseView, loggedRows, navIdle, quickWith, watchErrors } from './workout-helpers';

// PLAN SV3 (saving audit 1126 items 4 and 7, GitHub issue #8): a set the user logged, edited, deleted
// or restored ends exactly as their newest action says. (a) Discard is refused while a write is
// unresolved; (b) Undo of Discard brings back the workout, its counter and its unsent draft together;
// (c) an older Keep deleted, or a Delete from a stale edit sheet, never undoes a newer action.
// Deterministic, no sleeps: a write is held by a test transaction the test ends itself; a failed
// write is a refused IndexedDB call.

const SQUAT = 'barbell-back-squat';
type Win = Window & { __sv3Hold?: boolean; __sv3FailSets?: boolean };
type Kv = { key: string; value: string | null };

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'SV3 runs on iPhone 15 and iPhone SE'));

const weightSheet = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight' });
const editSheet = (page: Page) => page.getByRole('dialog', { name: 'Edit set' });
const sessionIdOf = (page: Page) => /#\/workout\/([\w-]+)/.exec(page.url())![1]!;
const activeSessions = async (page: Page) => (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
const setsOf = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).sort((a, b) => a.order - b.order);
/** In app navigation to Today: the page (and its running writes) stays alive. */
const toToday = async (page: Page) => {
  await page.evaluate(() => void (location.hash = '#/'));
  await expect(page.getByRole('button', { name: /Resume/ })).toBeVisible();
};

/** The squat's own screen of the workout (#/workout/:id/:exerciseId), in app. */
const openSquat = async (page: Page, id: string) => {
  await page.evaluate((h) => void (location.hash = h), `#/workout/${id}/${SQUAT}`);
  await expect(exerciseView(page, SQUAT)).toBeVisible();
};

/** Quick workout with squat; the first row picked at 135 lb (an unsent draft). */
async function squat135(page: Page) {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, SQUAT);
  await view.getByTestId('weight-cell').first().tap();
  await weightSheet(page).getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await weightSheet(page).getByRole('button', { name: 'Done' }).tap();
  await expect(view.getByTestId('weight-cell').first()).toHaveText('135');
  await navIdle(page);
  return view;
}

/**
 * Holds every write to `store`: a readwrite transaction on it that stays open (one request after
 * another) until `release`. A Log set journals first, so holding the journal keeps it queued while
 * Today still reads the workout. Resolves once the hold is in place.
 */
async function hold(page: Page, store: string) {
  await page.evaluate(
    (name) =>
      new Promise<void>((resolve, reject) => {
        const w = window as Win;
        w.__sv3Hold = true;
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(name, 'readwrite');
          const s = tx.objectStore(name);
          let first = true;
          const spin = () => {
            if (first) (first = false), resolve();
            if (w.__sv3Hold) s.get('sv3-hold').onsuccess = spin;
          };
          spin();
          tx.oncomplete = () => req.result.close();
        };
      }),
    store,
  );
}
const release = (page: Page) => page.evaluate(() => void ((window as Win).__sv3Hold = false));

/** The next Log set write is refused by IndexedDB (an injected write failure), once. */
async function failNextSetWrite(page: Page) {
  await page.evaluate(() => {
    const w = window as Win;
    w.__sv3FailSets = true;
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['add']>) {
      if (this.name === 'sets' && w.__sv3FailSets) {
        w.__sv3FailSets = false;
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return add.apply(this, args);
    };
  });
}

async function swipeLeft(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const b = (await row.boundingBox())!;
  const y = b.y + b.height / 2;
  const x0 = b.x + b.width - 24;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x0 - (b.width * 0.75 * i) / 10, y);
  await page.mouse.up();
}

test('(a) Discard with a Log write held: refused as still saving; once it lands the workout keeps its set', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat135(page);
  const id = sessionIdOf(page);
  await hold(page, 'journal');
  await checkCurrent(view).tap();
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(1);
  await toToday(page);
  const discard = page.getByTestId('discard-empty');
  await expect(discard).toBeVisible();
  await discard.tap();
  await expect(page.getByText('Still saving a set. Try again in a moment.')).toBeVisible();
  await expect(page.getByText('Empty workout discarded')).toHaveCount(0);
  expect((await activeSessions(page)).map((s) => s.id)).toEqual([id]);
  await release(page);
  // The write lands: the workout has its set, so there is nothing to discard any more.
  await expect.poll(async () => (await setsOf(page)).map((s) => [s.sessionId, s.load?.total])).toEqual([[id, 135]]);
  await expect(page.getByTestId('discard-empty')).toHaveCount(0);
  expect((await activeSessions(page)).map((s) => s.id)).toEqual([id]);
  expect(errors).toEqual([]);
});

test('(a) Discard after a failed Log: refused with plain words, the row still offers Try again', async ({ page }) => {
  const view = await squat135(page);
  const id = sessionIdOf(page);
  await failNextSetWrite(page);
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  await toToday(page);
  await page.getByTestId('discard-empty').tap();
  await expect(page.getByText('A set did not save. Open the workout to try again.')).toBeVisible();
  expect((await activeSessions(page)).map((s) => s.id)).toEqual([id]);
  await page.getByRole('button', { name: /Resume/ }).tap();
  await expect(page).toHaveURL(new RegExp(`#/workout/${id}`));
  await openSquat(page, id);
  await expect(exerciseView(page, SQUAT).getByTestId('weight-cell').first()).toHaveText('135');
});

test('(b) Undo of Discard brings back the workout, its counter and the unsent draft together, durably', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat135(page);
  const id = sessionIdOf(page);
  await expect(view.getByTestId('set-todo')).toHaveCount(3);
  await dbPut(page, { orderCounters: [{ sessionId: id, next: 3 }] });
  await toToday(page);
  await page.getByTestId('discard-empty').tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
  await expect.poll(async () => (await activeSessions(page)).length).toBe(0);
  await expect.poll(async () => (await dbAll<{ sessionId: string }>(page, 'orderCounters')).length).toBe(0);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByRole('button', { name: /Resume/ })).toBeVisible();
  // All three are stored by the time Today shows the workout again.
  expect((await activeSessions(page)).map((s) => s.id)).toEqual([id]);
  expect(await dbAll(page, 'orderCounters')).toEqual([{ sessionId: id, next: 3 }]);
  const drafts = (await dbAll<Kv>(page, 'kv')).find((r) => r.key === 'anygym-drafts');
  const rows = Object.values(JSON.parse(drafts?.value ?? '{}')[id] ?? {}) as Array<{ load?: { total: number } }>;
  expect(rows.map((d) => d.load?.total)).toContain(135);
  // A reload right away keeps it.
  await page.reload();
  await page.getByRole('button', { name: /Resume/ }).tap();
  await expect(page).toHaveURL(new RegExp(`#/workout/${id}`));
  await openSquat(page, id);
  await expect(exerciseView(page, SQUAT).getByTestId('weight-cell').first()).toHaveText('135');
  await expect(exerciseView(page, SQUAT).getByTestId('set-todo')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('(c) two pages: restored then edited in one, an older Keep it deleted in the other leaves the edited set', async ({ page, context }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  // While window.name is 'idb-fails' this page's tombstone writes are refused, so its Undo cannot land.
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
      if (window.name === 'idb-fails' && this.name === 'tombstones') throw new DOMException('boom', 'DataError');
      return put.apply(this, a);
    } as typeof put;
  });
  const view = await squat135(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const [logged] = await setsOf(page);
  await loggedRows(view).first().getByRole('button', { name: /Edit$/ }).tap();
  await editSheet(page).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(0);
  await page.evaluate(() => void (window.name = 'idb-fails'));
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByText('Could not bring that set back')).toBeVisible();
  // This page now holds the choice: Finish asks, Keep it deleted is on screen.
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const stuck = page.getByRole('dialog', { name: 'Undo did not finish' });
  await expect(stuck).toBeVisible();
  await page.evaluate(() => void (window.name = ''));
  // The second page opens the workout: its recovery puts the set back, then the lifter corrects it.
  const other = await context.newPage();
  await other.goto(page.url());
  const otherView = exerciseView(other, SQUAT);
  await expect(loggedRows(otherView)).toHaveCount(1);
  await loggedRows(otherView).first().tap();
  await editSheet(other).getByRole('button', { name: 'More reps' }).tap();
  await editSheet(other).getByRole('button', { name: 'Save' }).tap();
  await expect(editSheet(other)).toHaveCount(0);
  await expect.poll(async () => (await setsOf(other)).map((s) => s.reps)).toEqual([logged!.reps! + 1]);
  // Back on the first page, the older choice: Keep it deleted.
  await stuck.getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(stuck).toHaveCount(0);
  await expect.poll(async () => (await setsOf(page)).map((s) => [s.id, s.reps, s.load?.total])).toEqual([[logged!.id, logged!.reps! + 1, 135]]);
  await other.reload();
  await expect.poll(async () => (await setsOf(other)).map((s) => s.reps)).toEqual([logged!.reps! + 1]);
  expect(await dbAll(page, 'tombstones')).toHaveLength(0);
  await other.close();
  expect(errors.filter((e) => !/boom|DataError/.test(e))).toEqual([]);
});

test('(c) two pages: a Delete from a stale edit sheet leaves the row the other page removed (issue #8)', async ({ page, context }) => {
  const errors = watchErrors(page);
  const view = await squat135(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(view.getByTestId('set-todo')).toHaveCount(2);
  const other = await context.newPage();
  await other.goto(page.url());
  const otherView = exerciseView(other, SQUAT);
  await expect(loggedRows(otherView)).toHaveCount(1);
  // The second page has the set's edit sheet open...
  await loggedRows(otherView).first().tap();
  await expect(editSheet(other)).toBeVisible();
  // ...while the first page swipes the set away with its row.
  await swipeLeft(page, loggedRows(view).first());
  await expect.poll(async () => (await setsOf(page)).length).toBe(0);
  await expect(loggedRows(view)).toHaveCount(0);
  await expect(view.getByTestId('set-todo')).toHaveCount(2);
  // The stale sheet's Delete: nothing is left to delete, and the removed row stays removed.
  await editSheet(other).getByRole('button', { name: 'Delete set' }).tap();
  await expect(editSheet(other)).toHaveCount(0);
  await expect(other.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  for (const p of [page, other]) {
    await p.reload();
    const v = exerciseView(p, SQUAT);
    await expect(loggedRows(v)).toHaveCount(0);
    await expect(v.getByTestId('set-todo')).toHaveCount(2);
  }
  expect(await setsOf(page)).toEqual([]);
  await other.close();
  expect(errors).toEqual([]);
});
