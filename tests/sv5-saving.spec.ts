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

/** Only the drafts' IndexedDB copy of `page` holds this submitted row (a tab cut short: no journal, no localStorage copy). */
async function mirrorOnly(page: Page, sessionId: string, draft: Record<string, unknown>) {
  await page.evaluate(
    ({ sessionId, draft }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readwrite');
          const kv = tx.objectStore('kv');
          const got = kv.get('anygym-drafts');
          got.onsuccess = () => {
            const store = JSON.parse((got.result as { value?: string } | undefined)?.value ?? '{}') as Record<string, Record<string, unknown>>;
            store[sessionId] = { ...(store[sessionId] ?? {}), ['barbell-back-squat@0']: draft };
            kv.put({ key: 'anygym-drafts', value: JSON.stringify(store), at: Date.now() });
          };
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    { sessionId, draft },
  );
}

const lighter = { ...bar185, total: 135, perSide: [45] };
const submitted135 = (id: string) => ({ id, load: lighter, reps: 10, type: 'normal', rev: 1, submitted: 1, sent: { load: lighter, reps: 10, type: 'normal', at: Date.now() } });
/** A second page has no fixture handler for "Finish anyway?": it is answered here. */
const finishAnyway = async (p: Page) => p.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();

test('(A1) two pages: a 135 lb submission held only in the drafts copy, under the id of a saved 185 lb set: Finish ends without a reload, 185 saved once, 135 kept', async ({ page, context }) => {
  const errors = watchErrors(page);
  const view = await squat(page);
  // Page A logs row 1 (185 lb).
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const [saved] = await ownSets(page);
  const sessionId = sessionIdOf(page);
  // Page B, on the same workout, holds a submitted 135 lb for that same row id.
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(loggedRows(exerciseView(other, SQUAT))).toHaveCount(1);
  await navIdle(other);
  await mirrorOnly(other, sessionId, submitted135(saved!.id));
  // Finish in B, through its own sheets only: never stuck, never "0 sets did not save".
  await other.getByRole('button', { name: 'Finish', exact: true }).tap();
  await finishAnyway(other);
  await expect(other).toHaveURL(/\/done$/);
  await expect(other.getByTestId('unsaved-sheet')).toHaveCount(0);
  await other.reload();
  const sets = await ownSets(other);
  expect(sets.map((s) => [s.id, s.load?.total])).toEqual([[saved!.id, 185]]);
  // The 135 lb input is not lost: it is kept with the finished workout's pending rows (Undo on Today brings it back).
  const kept = (await dbAll<{ key: string; value: string }>(other, 'kv')).find((r) => r.key === `anygym-finish-pending:${sessionId}`);
  expect(JSON.parse(kept!.value).drafts).toContain('"total":135');
  await other.close();
  expect(errors).toEqual([]);
});

for (const choice of ['Finish without it', 'Try again'] as const) {
  test(`(A1) a submission held only in the drafts copy, nothing saved under its id: "1 set did not save", ${choice} ends without a reload`, async ({ page }) => {
    const errors = watchErrors(page);
    const view = await squat(page);
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(1);
    const sessionId = sessionIdOf(page);
    await mirrorOnly(page, sessionId, submitted135('sv5-lost'));
    // ("Finish anyway?" is answered by the fixture's handler on this page.)
    await page.getByRole('button', { name: 'Finish', exact: true }).tap();
    const sheet = page.getByRole('dialog', { name: 'Set not saved' });
    await expect(sheet.getByRole('heading')).toHaveText('1 set did not save');
    await sheet.getByRole('button', { name: choice }).tap();
    await expect(page).toHaveURL(/\/done$/);
    await page.reload();
    const sets = await ownSets(page);
    expect(sets.map((s) => s.load?.total)).toEqual(choice === 'Try again' ? [185, 135] : [185]);
    expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
    expect(errors).toEqual([]);
  });
}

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
