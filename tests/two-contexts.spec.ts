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
// Both were reproduced here first (the set gone with nothing said); these now pin the fixes.

const SQUAT = 'barbell-back-squat';
type Win = Window & { __release?: () => void; __heal?: () => void; __setWrite?: 'committed' | 'refused'; __refused?: string[] };

test.use({ finishAsk: 'ask' });
test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'two pages run on iPhone 15 and SE'));

const own = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);
const reps = async (page: Page) => (await own(page)).map((s) => s.reps);
const ended = async (page: Page) => (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).filter((s) => !s.id.startsWith('seed-')).some((s) => s.endedAt !== undefined);
const OTHER_TAB = 'This set was logged in another tab. Your numbers are the next row.';
const NOT_IN_WORKOUT = '1 set did not save. It is not in this workout.';
/** The browser's own signs that the lifter left the tab, or is back. */
const showPage = (page: Page, visible: boolean) =>
  page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
  }, visible ? 'visible' : 'hidden');

/** The next ✓ of `page` is stored, but its writes wait until release(). `refuse`: where the ✓'s own copy of the row is refused. */
async function holdNextLog(page: Page, refuse: { local?: boolean; mirror?: boolean } = {}) {
  await page.evaluate((refuse) => {
    const w = window as Win;
    const refused: string[] = (w.__refused = []);
    let held = false;
    let healed = false;
    w.__heal = () => void (healed = true);
    const frames: FrameRequestCallback[] = [];
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => (held ? frames.push(fn) : raf(fn));
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      if (held && !healed && refuse.local && k === 'anygym-drafts') {
        refused.push('local');
        throw new DOMException('full', 'QuotaExceededError');
      }
      return setItem.call(this, k, v);
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
      if (held && !healed && refuse.mirror && this.name === 'kv' && (a[0] as { key?: string }).key === 'anygym-drafts') {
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
/** The phone takes writes again; the frames are still held. */
const heal = (page: Page) => page.evaluate(() => (window as Win).__heal!());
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

test('(A) both copies of the ✓ refused and the journal waits: the other page finishes, Today says the set did not save, and Undo of Finish brings its row back', async ({ page, context }) => {
  const errors = watchErrors(page);
  const { other, first } = await secondSetHeld(page, context, { local: true, mirror: true });
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  await expect(other.getByTestId('finish-screen')).toBeVisible();
  // The first page stays on the workout until its Log came to an end.
  expect(page.url()).toContain('#/workout/');
  await release(page);
  await expect(page.getByTestId('toast-text')).toHaveText(NOT_IN_WORKOUT);
  await expect(page).toHaveURL(/#\/$/);
  expect(await reps(page)).toEqual([first]);
  // Undo of Finish, in the page that finished.
  await other.getByRole('button', { name: 'Done', exact: true }).tap();
  await other.getByRole('status').filter({ hasText: 'Workout saved' }).getByRole('button', { name: 'Undo', exact: true }).tap();
  const theirs = exerciseView(other, SQUAT);
  await expect(other).toHaveURL(/#\/workout\//);
  if (!(await theirs.isVisible())) await other.goto(`${other.url().replace(/\/$/, '')}/${SQUAT}`);
  await expect(loggedRows(theirs)).toHaveCount(1);
  await expect(theirs.getByTestId('set-todo').first().getByTestId('reps-cell')).toHaveText('12');
  await checkCurrent(theirs).tap();
  await expect(loggedRows(theirs)).toHaveCount(2);
  expect(await reps(other)).toEqual([first, 12]);
  expect(await dbAll(other, 'journal')).toEqual([]);
  expect(errors).toEqual([]);
});

/** Set 2 checked and held in the first page; the other page finished without it. */
async function finishedWithout(page: Page, context: BrowserContext) {
  const held = await secondSetHeld(page, context, { local: true, mirror: true });
  await held.other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(held.other);
  await expect(held.other.getByTestId('finish-screen')).toBeVisible();
  return held;
}

test('(A) the lifter goes back to Today while the Log is still running: Today says it once the Log failed', async ({ page, context }) => {
  await finishedWithout(page, context);
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page).toHaveURL(/#\/$/);
  await release(page);
  await expect(page.getByTestId('toast-text')).toHaveText(NOT_IN_WORKOUT);
  await expect(page.getByTestId('toast-text')).toHaveCount(0, { timeout: 15_000 });
});

test('(A) minimized before the other page finished: Today says it once the Log failed', async ({ page, context }) => {
  const { other } = await secondSetHeld(page, context, { local: true, mirror: true });
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page).toHaveURL(/#\/$/);
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  await expect(other.getByTestId('finish-screen')).toBeVisible();
  await release(page);
  await expect(page.getByTestId('toast-text')).toHaveText(NOT_IN_WORKOUT);
});

test('(A) Finish tapped while the first page waits for its Log: no second Finish, and Today says it', async ({ page, context }) => {
  await finishedWithout(page, context);
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const anyway = page.getByRole('button', { name: 'Finish anyway' });
  if (await anyway.isVisible()) await anyway.tap();
  await release(page);
  await expect(page.getByTestId('toast-text')).toHaveText(NOT_IN_WORKOUT);
  await expect(page).toHaveURL(/#\/$/);
});

test('(A) finished while the first page is hidden: it says so when the lifter is back, not before', async ({ page, context }) => {
  const { other } = await secondSetHeld(page, context, { local: true, mirror: true });
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  await expect(other.getByTestId('finish-screen')).toBeVisible();
  await heal(page);
  await showPage(page, false); // the Log is written now, without frames
  await expect.poll(() => setWrite(page)).toBe('refused');
  await release(page);
  await expect(page).toHaveURL(/#\/$/); // on Today already, with nothing said to a hidden page
  await expect(page.getByTestId('toast-text').filter({ hasText: NOT_IN_WORKOUT })).toHaveCount(0);
  await showPage(page, true);
  await expect(page.getByTestId('toast-text')).toHaveText(NOT_IN_WORKOUT);
});

test('(A) the lifter leaves right after the ✓: the set is written without waiting for frames, and Finish in the other page has it', async ({ page, context }) => {
  const { other, first } = await secondSetHeld(page, context, { local: true, mirror: true });
  await heal(page);
  await showPage(page, false); // still no frames: release() is never called
  await expect.poll(() => setWrite(page)).toBe('committed');
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  await expect(other).toHaveURL(/\/done$/);
  expect(await reps(other)).toEqual([first, 12]);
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
  await expect(page.getByTestId('toast-text')).toHaveText(OTHER_TAB);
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

test('(B) the last planned row checked in both pages: the row put back is an extra one, and Finish asks about it', async ({ page, context }) => {
  const view = await squat(page);
  for (const n of [1, 2]) {
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(n);
  }
  await navIdle(page);
  const other = await secondPage(page, context, 2);
  await fillReps(view, view.getByTestId('set-todo').first(), 12);
  await holdNextLog(page);
  await checkCurrent(view).tap();
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(1);
  const theirs = exerciseView(other, SQUAT);
  await fillReps(theirs, theirs.getByTestId('set-todo').first(), 8);
  await checkCurrent(theirs).tap();
  await expect(loggedRows(theirs)).toHaveCount(3);
  await release(page);
  await expect(page.getByTestId('toast-text')).toHaveText(OTHER_TAB);
  await expect(view.getByTestId('set-todo').first().getByTestId('reps-cell')).toHaveText('12');
  // Every planned set is done, so without that row Finish asks nothing.
  const finish = page.getByRole('button', { name: 'Finish', exact: true });
  await finish.tap();
  const question = page.getByRole('dialog', { name: 'Finish anyway?' });
  await expect(question).toContainText('1 exercise left');
  await question.getByRole('button', { name: 'Keep going' }).tap();
  await expect(question).toHaveCount(0);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(4);
  await navIdle(page);
  await finish.tap();
  await expect(page).toHaveURL(/\/done$/);
  expect((await reps(page)).slice(2)).toEqual([8, 12]);
});
