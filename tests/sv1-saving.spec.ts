import { expect, test, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { doubleTap, waitOutCloseGuard } from './helpers/touch';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, quickWith, seedFinished, watchErrors } from './workout-helpers';

// PLAN SV1 (saving audit 1126 items 1 and 2, weights audit 1127 items 1 and 2): every checked set gets
// its own write and shows as logged only after that write committed; Finish waits for a write still
// running and never ends a workout without a checked set; Retry saves exactly what was submitted.
// Deterministic, no sleeps: a Log set write is held by a test transaction the test ends itself, and
// a failed write is a refused IndexedDB add.

const SQUAT = 'barbell-back-squat';
type Win = Window & { __sv1Hold?: boolean; __sv1FailSets?: boolean };

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'SV1 runs on iPhone 15 and iPhone SE'));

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

/** The reps the first two rows to do show now. */
const shownReps = async (view: ReturnType<typeof exerciseView>) => (await view.getByTestId('reps-cell').allTextContents()).slice(0, 2).map(Number) as [number, number];

/** The computed colour of a design token, as the browser writes colours (rgb(...)). */
const tokenColor = (page: Page, token: string) =>
  page.evaluate((t) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${t})`;
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, token);
const svgColor = (l: ReturnType<Page['locator']>) => l.evaluate((el) => getComputedStyle(el).color);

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

test('two rapid checks on different rows with a held write: both end saved, neither shows as logged before its write', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  const [a, b] = await shownReps(view);
  await holdWrites(page);
  await checkCurrent(view).tap();
  // The next row's ✓, at once (another spot, so not a double tap).
  await view.getByTestId('check').first().tap();
  // Both checked rows show they are on their way, and neither is a logged set yet.
  await expect(view.locator('[data-testid="set-todo"][data-sending]')).toHaveCount(2);
  await expect(loggedRows(view)).toHaveCount(0);
  await release(page);
  await expect(loggedRows(view)).toHaveCount(2);
  await expect(view.getByTestId('set-todo')).toHaveCount(1);
  const sets = await ownSets(page);
  expect(sets.map((s) => [s.reps, s.load?.total])).toEqual([
    [a, 185],
    [b, 185],
  ]);
  expect(new Set(sets.map((s) => s.id)).size).toBe(2);
  expect(errors).toEqual([]);
});

test('a double tap on one row\'s ✓ while its write is held is one set (the M17 same spot guard and the claim agree)', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  await holdWrites(page);
  await doubleTap(page, checkCurrent(view));
  await release(page);
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(view.getByTestId('set-todo')).toHaveCount(2);
  expect(await ownSets(page)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('the tick before the commit: grey (the secondary token) while the write is held, white only once it is saved', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  const [grey, white] = [await tokenColor(page, '--text-2'), await tokenColor(page, '--text')];
  expect(grey).not.toBe(white);
  await holdWrites(page);
  await checkCurrent(view).tap();
  const pending = view.locator('[data-testid="set-todo"][data-sending]');
  await expect(pending).toHaveCount(1);
  await expect.poll(() => svgColor(pending.locator('svg'))).toBe(grey);
  await expect(loggedRows(view)).toHaveCount(0);
  await release(page);
  await expect(loggedRows(view)).toHaveCount(1);
  await expect.poll(() => svgColor(loggedRows(view).first().locator('svg').last())).toBe(white);
  expect(errors).toEqual([]);
});

test('reduced motion: the pending tick has the same grey and does not move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const view = await squat(page);
  const grey = await tokenColor(page, '--text-2');
  await holdWrites(page);
  await checkCurrent(view).tap();
  const circle = view.locator('[data-testid="set-todo"][data-sending] [data-testid="check-current"] > span');
  await expect.poll(() => svgColor(circle.locator('svg'))).toBe(grey);
  expect(await circle.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  await release(page);
  await expect(loggedRows(view)).toHaveCount(1);
});

test('two rapid checks, the first write fails: the second row still gets its own write, the first offers Try again', async ({ page }) => {
  const view = await squat(page);
  const [a, b] = await shownReps(view);
  expect(a).not.toBe(b); // the rows differ (the plan asks one more rep on set 1), so the saved order shows
  await failNextSetWrite(page);
  await holdWrites(page);
  await checkCurrent(view).tap();
  await view.getByTestId('check').first().tap();
  await release(page);
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(page.getByText('Could not save that set')).toBeVisible();
  expect((await ownSets(page)).map((s) => s.reps)).toEqual([b]);
  // Try again saves the failed row once, with what it submitted.
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  const sets = await ownSets(page);
  // Saved in the order they were done (tap order), not the order the writes landed: the retried first row keeps its place.
  expect(sets.map((s) => [s.reps, s.load?.total])).toEqual([
    [a, 185],
    [b, 185],
  ]);
  // The exercise screen reads the same order.
  await expect(loggedRows(view).getByTestId('saved-amount')).toHaveText([String(a), String(b)]);
  expect(new Set(sets.map((s) => s.id)).size).toBe(2);
});

test('Finish while a write is held: it says it is still saving, waits, then finishes with that set', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  const [a] = await shownReps(view);
  await holdWrites(page);
  await checkCurrent(view).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByText('Still saving a set. Finishing once it is saved.')).toBeVisible();
  await expect(page).not.toHaveURL(/\/done$/);
  await release(page);
  await expect(page).toHaveURL(/\/done$/);
  expect((await ownSets(page)).map((s) => [s.reps, s.load?.total])).toEqual([[a, 185]]);
  const sessions = await dbAll<{ id: string; endedAt?: number }>(page, 'sessions');
  expect(sessions.filter((s) => !s.id.startsWith('seed-')).every((s) => s.endedAt !== undefined)).toBe(true);
  expect(errors).toEqual([]);
});

test('Finish waiting on a held write, then Back: that Finish is cancelled, checks work again, nothing finishes on its own', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  const [a, b] = await shownReps(view);
  await holdWrites(page);
  await checkCurrent(view).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByText('Still saving a set. Finishing once it is saved.')).toBeVisible();
  await page.goBack();
  await page.goForward();
  await expect(view).toBeVisible();
  // The screen is alive: the next row's ✓ is taken (it shows it is on its way), queued behind the held write.
  await view.getByTestId('check').first().tap();
  await expect(view.getByTestId('set-todo').nth(1)).toHaveAttribute('data-sending', /.*/);
  await expect(loggedRows(view)).toHaveCount(0);
  await release(page);
  await expect(loggedRows(view)).toHaveCount(2);
  await expect(page).not.toHaveURL(/\/done$/);
  expect((await ownSets(page)).map((s) => s.reps)).toEqual([a, b]);
  const sessions = (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).filter((s) => !s.id.startsWith('seed-'));
  expect(sessions.map((s) => s.endedAt)).toEqual([undefined]);
  expect(errors).toEqual([]);
});

test('Replace or Remove while a set of that exercise is still saving: refused with words, the set lands under it', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  await holdWrites(page);
  await checkCurrent(view).tap();
  const menu = () => view.getByRole('button', { name: 'More for Barbell Back Squat', exact: true });
  await menu().tap();
  await page.getByTestId('replace-row').tap();
  await expect(page.getByText('Still saving a set. Try again in a moment.')).toBeVisible();
  await expect(page.getByRole('dialog', { name: /Replace|Swap/ })).toHaveCount(0);
  await waitOutCloseGuard(page);
  await menu().tap();
  await page.getByRole('button', { name: /^Remove/ }).tap();
  // A new toast of the same words (the first may still be sliding away).
  await expect(page.locator('[role="status"]:not([data-leaving])').getByText('Still saving a set. Try again in a moment.')).toBeVisible();
  await expect(view).toBeVisible();
  await release(page);
  await expect(loggedRows(view)).toHaveCount(1);
  const sets = await ownSets(page);
  expect(sets.map((s) => s.exerciseId)).toEqual([SQUAT]);
  const sessions = (await dbAll<{ id: string; exerciseIds?: string[] }>(page, 'sessions')).filter((s) => !s.id.startsWith('seed-'));
  expect(sessions[0]!.exerciseIds).toEqual([SQUAT]);
  expect(errors).toEqual([]);
});

test('a failed write, then the row is edited: Finish refuses, and Try again saves what was checked, not the edit', async ({ page }) => {
  const view = await squat(page);
  const [a] = await shownReps(view);
  await failNextSetWrite(page);
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  await expect(loggedRows(view)).toHaveCount(0);
  // The lifter changes the failed row's reps afterwards (one more).
  await view.getByTestId('reps-cell').first().tap();
  await view.getByRole('button', { name: 'More reps' }).tap();
  await view.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(view.getByTestId('reps-cell').first()).toHaveText(String(a + 1));
  // Finish never ends the workout without the checked set: it asks.
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const sheet = page.getByRole('dialog', { name: 'Set not saved' });
  await expect(sheet.getByRole('heading')).toHaveText('1 set did not save');
  expect(await ownSets(page)).toEqual([]);
  await sheet.getByRole('button', { name: 'Try again' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  // Exactly what the ✓ submitted, not the rep added afterwards.
  expect((await ownSets(page)).map((s) => [s.reps, s.load?.total, s.kind])).toEqual([[a, 185, 'work']]);
});
