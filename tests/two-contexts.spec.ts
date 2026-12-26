import { expect, test, type BrowserContext, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { checkCurrent, dbAll, exerciseView, fillReps, finishAnyway, loggedRows, navIdle, squat, watchErrors } from './workout-helpers';

// Two pages of the app on one phone (one localStorage, one IndexedDB), the real flow of the two races
// whose orderings are proved in src/screens/workout/__tests__/two-contexts-finish.test.ts (claim A) and
// two-contexts-same-row.test.ts (claim B). Here: what the person sees.
//
// How a write is held: a Log writes its journal entry two animation frames after its ✓ (idleAfterPaint).
// From that ✓ on, the page gets no animation frames, as a browser does with a tab the lifter left; then
// they run again. No IndexedDB transaction is held open (the other page would queue behind it).
//
// The two defects are marked with test.fail() just before their last assertion, never at the top: a
// setup that breaks still fails the test.

const SQUAT = 'barbell-back-squat';
type Win = Window & { __release?: () => void; __setWrite?: 'committed' | 'refused'; __refused?: string[] };

test.beforeEach(() => test.skip(test.info().project.name !== 'iPhone 15', 'two pages run on iPhone 15'));

const own = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);
const reps = async (page: Page) => (await own(page)).map((s) => s.reps);
const ended = async (page: Page) => (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).filter((s) => !s.id.startsWith('seed-')).some((s) => s.endedAt !== undefined);
const notSaved = (page: Page) => page.getByText(/(could|did) not (be )?save/i);

/** The next ✓ of `page` is stored, but its writes wait until release(). `refuse`: where the ✓'s own copy of the row is refused. */
async function holdNextLog(page: Page, refuse: { local?: boolean; mirror?: boolean } = {}) {
  await page.evaluate((refuse) => {
    const w = window as Win;
    const refused: string[] = (w.__refused = []);
    let held = false;
    const frames: FrameRequestCallback[] = [];
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => (held ? frames.push(fn) : raf(fn));
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      if (held && refuse.local && k === 'anygym-drafts') {
        refused.push('local');
        throw new DOMException('full', 'QuotaExceededError');
      }
      return setItem.call(this, k, v);
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
      if (held && refuse.mirror && this.name === 'kv' && (a[0] as { key?: string }).key === 'anygym-drafts') {
        refused.push('mirror');
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return put.apply(this, a);
    } as typeof put;
    // How the set's own transaction ended (logSet: the only write over orderCounters and submissions
    // here), heard from its first read. Dexie binds IDBDatabase.transaction as it opens, so not there.
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, ...a: Parameters<IDBObjectStore['get']>) {
      const tx = this.transaction;
      if (this.name === 'sets' && tx.mode === 'readwrite' && tx.objectStoreNames.contains('orderCounters') && tx.objectStoreNames.contains('submissions')) {
        tx.addEventListener('complete', () => (w.__setWrite = 'committed'));
        tx.addEventListener('abort', () => (w.__setWrite = 'refused'));
      }
      return get.apply(this, a);
    };
    window.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-testid^="check"]')) held = true; }, { capture: true, once: true });
    w.__release = () => {
      held = false;
      for (const fn of frames.splice(0)) raf(fn);
    };
  }, refuse);
}
const release = (page: Page) => page.evaluate(() => (window as Win).__release!());
const setWrite = (page: Page) => page.evaluate(() => (window as Win).__setWrite ?? 'waiting');

/** The same workout open in a second page. */
async function secondPage(page: Page, context: BrowserContext, logged: number) {
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(loggedRows(exerciseView(other, SQUAT))).toHaveCount(logged);
  await expect(exerciseView(other, SQUAT).getByTestId('set-todo')).toHaveCount(3 - logged);
  await navIdle(other);
  return other;
}

/** One set saved, the workout open in both pages, then set 2 checked in the first page and held. */
async function secondSetHeld(page: Page, context: BrowserContext, refuse: { local?: boolean; mirror?: boolean }) {
  const view = await squat(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await navIdle(page);
  const first = (await reps(page))[0]!;
  const other = await secondPage(page, context, 1);
  await fillReps(view, view.getByTestId('set-todo').first(), 12);
  await holdNextLog(page, refuse);
  await checkCurrent(view).tap();
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(1); // shown checked
  await expect.poll(() => page.evaluate(() => [...new Set((window as Win).__refused)].sort())).toEqual(Object.keys(refuse).sort());
  expect(await dbAll(page, 'journal')).toEqual([]); // held
  return { other, first };
}

test('(A) the drafts copy fails and the journal waits: Finish in the other page refuses, and the set is saved once', async ({ page, context }) => {
  const errors = watchErrors(page);
  const { other, first } = await secondSetHeld(page, context, { mirror: true });
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  const sheet = other.getByRole('dialog', { name: 'Set not saved' });
  await expect(sheet.getByRole('heading')).toHaveText('1 set did not save');
  expect(await ended(other)).toBe(false);
  await release(page);
  await expect.poll(() => setWrite(page)).toBe('committed');
  await expect.poll(() => reps(page)).toEqual([first, 12]);
  await sheet.getByRole('button', { name: 'Try again' }).tap();
  await expect(other).toHaveURL(/\/done$/);
  expect(await reps(other)).toEqual([first, 12]);
  expect(errors).toEqual([]);
});

test('(A) both copies of the ✓ refused and the journal waits: the other page finishes, and the person is told the set did not save', async ({ page, context }) => {
  const { other } = await secondSetHeld(page, context, { local: true, mirror: true });
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  // Finish may refuse one day (a fix); today it ends the workout with one set.
  await expect(other.getByTestId('unsaved-sheet').or(other.getByTestId('finish-screen')).first()).toBeVisible();
  await release(page);
  await expect.poll(() => setWrite(page)).not.toBe('waiting');
  // THE DEFECT (REPRODUCED). Correct: the set is saved, or the first page says it did not save. Today
  // the workout ended under it, so the first page has already gone to Today, and "Could not save that
  // set" is said to a screen that is gone.
  test.fail();
  await expect(async () => expect((await reps(page)).includes(12) || (await notSaved(page).count()) > 0).toBe(true)).toPass({ timeout: 3000 });
});

test('(B) the same row checked in both pages, the first ✓ written last: its reps are the next row to do', async ({ page, context }) => {
  const view = await squat(page);
  const other = await secondPage(page, context, 0);
  // The first ✓: 12 reps, then the lifter goes to the other page.
  await fillReps(view, view.getByTestId('set-todo').first(), 12);
  await holdNextLog(page);
  await checkCurrent(view).tap();
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(1);
  // The other page has the same row, still to do; checked there with 8 reps.
  const theirs = exerciseView(other, SQUAT);
  await fillReps(theirs, theirs.getByTestId('set-todo').first(), 8);
  await checkCurrent(theirs).tap();
  await expect(loggedRows(theirs)).toHaveCount(1);
  expect(await reps(other)).toEqual([8]);
  await release(page);
  await expect.poll(() => setWrite(page)).not.toBe('waiting');
  // The 8 stays saved; the 12 is the next row, still to do, in both pages and after a reload.
  for (const v of [view, theirs]) {
    await expect(loggedRows(v)).toHaveCount(1);
    await expect(v.getByTestId('set-todo').first().getByTestId('reps-cell')).toHaveText('12');
  }
  await expect.poll(() => dbAll(page, 'journal')).toEqual([]);
  await page.reload();
  await expect(view.getByTestId('set-todo').first().getByTestId('reps-cell')).toHaveText('12');
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  expect(await reps(page)).toEqual([8, 12]);
});
