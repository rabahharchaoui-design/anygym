// Several deletes offered back by one Undo ("2 sets deleted", after a question at Finish was closed): every
// exercise is in its own place again and every set in its own order with its own values, whichever was
// deleted first, also on a full phone. A delete whose window was over before stays deleted.
import { expect, test, type Page } from './fixtures';
import { waitOutCloseGuard } from './helpers/touch';
import { UNDO_MS } from '../src/lib/undoQueue';
import { PAST_UNDO_MS } from './helpers/undo';
import { bar185, dbAll, dbPut, exerciseView, loggedRows, logSets, pagePast, quickWith, seedFinished } from './workout-helpers';

test.use({ finishAsk: 'ask' });
type S = { id: string; sessionId: string; exerciseId: string; order: number; reps?: number };
const SQUAT = 'barbell-back-squat';
const INCLINE = 'barbell-incline-bench-press';
const PRESS = 'leg-press';
/** Never removed: with no exercise left the picker would open by itself. */
const LAST = 'leg-extension';
const PICKS: Record<string, [string, string]> = { [SQUAT]: ['back squat', 'Barbell Back Squat'], [INCLINE]: ['incline bench', 'Barbell Incline Bench Press'], [PRESS]: ['leg press', 'Leg Press'], [LAST]: ['leg extension', 'Leg Extension'] };
const ORDER = [SQUAT, INCLINE, PRESS, LAST];

const mySets = async (page: Page) => (await dbAll<S>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);
const exercises = async (page: Page) => (await dbAll<{ exerciseIds: string[]; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)?.exerciseIds;
const tombstones = async (page: Page) => (await dbAll(page, 'tombstones')).length;
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true });
const toastText = (page: Page) => page.locator('[role="status"]:not([data-leaving])').getByTestId('toast-text');
const listUrl = (page: Page) => page.url().replace(/(#\/workout\/[^/?]+).*/, '$1');
const open = async (page: Page, id: string) => {
  // Going to the address it is on would load the app anew, and end this app run.
  if (!page.url().endsWith(`/${id}`)) await page.goto(`${listUrl(page)}/${id}`);
  await expect(exerciseView(page, id)).toBeVisible();
};

// These are about order, not time: every Undo window is ten times as long, so a busy machine makes all the
// deletes inside it. `usual` gives the windows that start next their real length.
test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript((undo) => {
    const w = window as unknown as { __usual?: boolean };
    const set = window.setTimeout.bind(window);
    window.setTimeout = ((f: TimerHandler, ms = 0, ...rest: unknown[]) => set(f, !w.__usual && ms >= undo && ms <= 2 * undo + 1000 ? ms * 10 : ms, ...rest)) as typeof window.setTimeout;
  }, UNDO_MS);
});
const usual = (page: Page, on: boolean) => page.evaluate((v) => void ((window as unknown as { __usual: boolean }).__usual = v), on);

/** Squat, Incline, Leg Press and Leg Extension with this many sets logged on each; every set has its own reps. What is stored then. */
async function workout(page: Page, logged: Record<string, number>) {
  const three = [10, 10, 10].map((reps) => ({ reps, load: bar185 }));
  await page.goto('./');
  const press = { kind: 'plate_machine', unit: 'lb', total: 140, barWeight: 50, perSide: [45], collars: 0 };
  const gymId = await seedFinished(page, { [SQUAT]: three, [INCLINE]: three, [PRESS]: three.map((x) => ({ ...x, load: press })) });
  const gym = (await dbAll<{ id: string; equipmentWeights?: object }>(page, 'gyms')).find((g) => g.id === gymId)!;
  await dbPut(page, { gyms: [{ ...gym, equipmentWeights: { ...gym.equipmentWeights, [PRESS]: { kind: 'starting_resistance', value: 50 } } }] });
  await quickWith(page, ORDER.map((id) => PICKS[id]!));
  await expect.poll(() => exercises(page)).toEqual(ORDER);
  for (const [id, n] of Object.entries(logged)) {
    await open(page, id);
    await logSets(page, exerciseView(page, id), n);
  }
  const all = Object.values(logged).reduce((a, b) => a + b, 0);
  await expect.poll(async () => (await mySets(page)).length).toBe(all);
  await dbPut(page, { sets: (await mySets(page)).map((s, i) => ({ ...s, reps: 5 + i })) });
  await page.reload();
  const before = await mySets(page);
  expect(before.map((s) => s.reps)).toEqual(before.map((_, i) => 5 + i));
  return before;
}

/** The exercise goes with its sets (its ⋯ menu). */
async function removeExercise(page: Page, id: string) {
  const [had, stored] = [(await mySets(page)).filter((s) => s.exerciseId === id).length, await tombstones(page)];
  await open(page, id);
  const view = exerciseView(page, id);
  await expect(loggedRows(view)).toHaveCount(had);
  await view.getByRole('button', { name: /^More for / }).tap();
  await page.getByRole('dialog', { name: / options$/ }).getByRole('button', { name: /^Remove/ }).tap();
  await expect.poll(async () => (await exercises(page))!.includes(id)).toBe(false);
  await expect.poll(() => tombstones(page)).toBe(stored + had);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** One logged row deleted from its Edit sheet. */
async function deleteRow(page: Page, id: string, at: number) {
  await open(page, id);
  const rows = loggedRows(exerciseView(page, id));
  const [n, stored] = [(await mySets(page)).filter((s) => s.exerciseId === id).length, await tombstones(page)];
  await expect(rows).toHaveCount(n);
  await rows.nth(at).getByRole('button', { name: /Edit$/ }).tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect(rows).toHaveCount(n - 1);
  await expect.poll(() => tombstones(page)).toBe(stored + 1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Finish, then no: one Undo offers what was just deleted. */
async function calledOff(page: Page, words: string) {
  await finish(page).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep going' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(toastText(page)).toHaveText(words);
  await waitOutCloseGuard(page);
}

/** Stored and shown as it was: the exercises in order, and each one's sets in order with their values. */
async function asBefore(page: Page, before: S[]) {
  await expect.poll(() => mySets(page)).toEqual(before);
  await expect.poll(() => exercises(page)).toEqual(ORDER);
  expect(await tombstones(page)).toBe(0);
  for (const id of new Set(before.map((s) => s.exerciseId))) {
    await open(page, id);
    const mine = before.filter((s) => s.exerciseId === id);
    const rows = loggedRows(exerciseView(page, id));
    await expect(rows).toHaveCount(mine.length);
    expect(await rows.evaluateAll((l) => l.map((r) => r.getAttribute('data-set-id')))).toEqual(mine.map((s) => s.id));
    for (const [i, s] of mine.entries()) await expect(rows.nth(i)).toContainText(String(s.reps));
  }
}

test('two exercises removed with their sets, "Discard workout?" closed, one Undo: the exercises are in their order again', async ({ page }) => {
  const before = await workout(page, { [SQUAT]: 1, [INCLINE]: 1 });
  await removeExercise(page, SQUAT);
  await removeExercise(page, INCLINE);
  await finish(page).tap();
  const ask = page.getByRole('dialog', { name: 'Discard workout?' });
  await expect(ask).toBeVisible();
  await waitOutCloseGuard(page);
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(toastText(page)).toHaveText('2 sets deleted');
  await waitOutCloseGuard(page);
  await undo(page).tap();
  await asBefore(page, before);
});

for (const [name, first] of [['the later one first', [INCLINE, SQUAT]], ['three, the middle one first', [INCLINE, SQUAT, PRESS]], ['three, first to last', [SQUAT, INCLINE, PRESS]], ['three, last to first', [PRESS, INCLINE, SQUAT]]] as const) {
  test(`exercises removed with their sets, ${name}: one Undo puts every one back in its place`, async ({ page }) => {
    const before = await workout(page, Object.fromEntries(ORDER.filter((id) => (first as readonly string[]).includes(id)).map((id) => [id, 1])));
    for (const id of first) await removeExercise(page, id);
    await calledOff(page, `${first.length} sets deleted`);
    await undo(page).tap();
    await asBefore(page, before);
  });
}

for (const [name, rows] of [['the first, then the next', [0, 0]], ['the last, then the one before', [2, 1]], ['all three, the middle one first', [1, 0, 0]]] as const) {
  test(`sets of one exercise deleted, ${name}: one Undo puts them back in their order with their values`, async ({ page }) => {
    const before = await workout(page, { [SQUAT]: 3 });
    for (const at of rows) await deleteRow(page, SQUAT, at);
    await calledOff(page, `${rows.length} sets deleted`);
    await undo(page).tap();
    await asBefore(page, before);
  });
}

test('a set deleted, then its exercise and another removed with the rest: one Undo puts all back', async ({ page }) => {
  const before = await workout(page, { [SQUAT]: 2, [INCLINE]: 1 });
  await deleteRow(page, SQUAT, 0);
  await removeExercise(page, SQUAT);
  await removeExercise(page, INCLINE);
  await calledOff(page, '3 sets deleted');
  await undo(page).tap();
  await asBefore(page, before);
});

test('one deleted earlier, its Undo over, stays deleted: one Undo puts back only the later ones', async ({ page }) => {
  const before = await workout(page, { [SQUAT]: 2, [INCLINE]: 1 });
  await usual(page, true);
  await deleteRow(page, SQUAT, 0).catch(async (e) => {
    if ((await tombstones(page)) !== 0) throw e; // over before the test looked
  });
  await expect.poll(() => tombstones(page), { timeout: PAST_UNDO_MS * 3 }).toBe(0);
  await usual(page, false);
  await removeExercise(page, SQUAT);
  await removeExercise(page, INCLINE);
  await calledOff(page, '2 sets deleted');
  await undo(page).tap();
  await asBefore(page, before.slice(1));
  await pagePast(page, PAST_UNDO_MS);
  expect(await mySets(page)).toEqual(before.slice(1));
});

/** The next writes that put an exercise back find no room, one per `true`. */
async function fullPhone(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __full?: boolean[] };
    const tx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, s: string | string[], m?: IDBTransactionMode, o?: IDBTransactionOptions) {
      const names = typeof s === 'string' ? [s] : [...s];
      if (m === 'readwrite' && names.join() === 'sessions' && w.__full?.length && w.__full.shift()) throw new DOMException('disk full', 'QuotaExceededError');
      return tx.call(this, s, m, o);
    } as typeof IDBDatabase.prototype.transaction;
  });
}
const failPuttingBack = (page: Page, plan: boolean[]) => page.evaluate((p) => void ((window as unknown as { __full: boolean[] }).__full = p), plan);
const failsLeft = (page: Page) => page.evaluate(() => (window as unknown as { __full: boolean[] }).__full.length);

test('a full phone, both exercises find no room at first: freeing the pictures puts both back in their order', async ({ page }) => {
  await fullPhone(page);
  const before = await workout(page, { [SQUAT]: 1, [INCLINE]: 1 });
  await removeExercise(page, INCLINE);
  await removeExercise(page, SQUAT);
  await calledOff(page, '2 sets deleted');
  await failPuttingBack(page, [true, true]);
  await undo(page).tap();
  await asBefore(page, before);
  expect(await failsLeft(page)).toBe(0);
});

test('a full phone, only the first one finds no room and comes back after the other: still in their order', async ({ page }) => {
  await fullPhone(page);
  const before = await workout(page, { [SQUAT]: 1, [INCLINE]: 1 });
  await removeExercise(page, INCLINE);
  await removeExercise(page, SQUAT);
  await calledOff(page, '2 sets deleted');
  await failPuttingBack(page, [true, false]);
  await undo(page).tap();
  await asBefore(page, before);
});

test('removed with their sets, then Finish and Bring them back: the workout is saved with the exercises in their order', async ({ page }) => {
  const before = await workout(page, { [SQUAT]: 1, [INCLINE]: 1, [PRESS]: 1 });
  await removeExercise(page, SQUAT);
  await removeExercise(page, INCLINE);
  await finish(page).tap();
  await page.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();
  await page.getByRole('dialog', { name: 'Keep it deleted?' }).getByRole('button', { name: 'Bring them back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toEqual(before);
  const mine = (await dbAll<{ id: string; exerciseIds: string[] }>(page, 'sessions')).find((s) => s.id === before[0]!.sessionId)!;
  expect(mine.exerciseIds).toEqual(ORDER);
});

test('a full phone, one exercise finds no room at all: the other is back in its place, and Finish brings the first one back to its own', async ({ page }) => {
  await fullPhone(page);
  const before = await workout(page, { [SQUAT]: 1, [INCLINE]: 1 });
  await removeExercise(page, INCLINE);
  await removeExercise(page, SQUAT);
  await calledOff(page, '2 sets deleted');
  // Both start, then the first tries again and fails again.
  await failPuttingBack(page, [true, false, true]);
  await undo(page).tap();
  await expect(page.getByText('Could not put it back')).toBeVisible();
  await expect.poll(async () => (await mySets(page)).length).toBe(1);
  expect(await tombstones(page)).toBe(1);
  await finish(page).tap();
  await page.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();
  await page.getByRole('dialog', { name: 'Undo did not finish' }).getByRole('button', { name: 'Try again' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toEqual(before);
  const mine = (await dbAll<{ id: string; exerciseIds: string[] }>(page, 'sessions')).find((x) => x.id === before[0]!.sessionId)!;
  expect(mine.exerciseIds).toEqual(ORDER);
});
