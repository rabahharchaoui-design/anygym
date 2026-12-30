// Finish inside a deleted set's 5 s Undo window, with other sets logged: the set is asked about first
// ("Keep the set you deleted?"), as after a restart, and never dropped with its Undo toast.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { waitOutCloseGuard } from './helpers/touch';
import { backElsewhere } from './helpers/undo';
import { bar185, dbAll, exerciseView, loggedRows, logSets, quickWith, seedFinished, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
const mySets = async (page: Page) => (await dbAll<{ id: string }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-'));
const tombstones = async (page: Page) => (await dbAll(page, 'tombstones')).length;
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const anyway = (page: Page) => page.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' });
const pastTheWindow = (page: Page) => page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), UNDO_MS + 500);

/** `log` squat sets, the last `del` of them deleted a moment ago. */
async function justDeleted(page: Page, log: number, del: number) {
  const view = await squat(page);
  await logSets(page, view, log);
  for (let left = log; left > log - del; left--) {
    await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
    await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
    await expect(loggedRows(view)).toHaveCount(left - 1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await expect.poll(() => tombstones(page)).toBe(del);
}

test('Bring it back: the question comes before the workout is saved, and it is saved with the set', async ({ page }) => {
  const errors = watchErrors(page);
  await justDeleted(page, 3, 1);
  await finish(page).tap();
  await anyway(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await expect(question(page)).not.toContainText('may have closed'); // it never did
  expect(await tombstones(page)).toBe(1);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(3);
  expect(errors).toEqual([]);
});

test('Keep them deleted: two sets are one question, then the workout is saved without them', async ({ page }) => {
  const errors = watchErrors(page);
  await justDeleted(page, 3, 2);
  await finish(page).tap();
  await anyway(page).tap();
  await expect(question(page)).toContainText('Keep the 2 sets you deleted?');
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Keep them deleted' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
  expect(await tombstones(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the window running out behind "Finish anyway?" (its Undo cannot be tapped there) still asks', async ({ page }) => {
  await justDeleted(page, 2, 1);
  await finish(page).tap();
  await expect(anyway(page)).toBeVisible();
  await pastTheWindow(page);
  await anyway(page).tap();
  await expect(question(page)).toBeVisible();
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(2);
});

const left = (page: Page) => page.getByRole('dialog', { name: 'Finish anyway?' });
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true });

for (const how of ['Keep going', 'Finish anyway? closed', 'the question closed'] as const) {
  /** Finish, then no: the workout goes on. */
  const notNow = async (page: Page) => {
    await finish(page).tap();
    await expect(left(page)).toBeVisible();
    await waitOutCloseGuard(page);
    if (how === 'Keep going') await left(page).getByRole('button', { name: 'Keep going' }).tap();
    else if (how === 'Finish anyway? closed') await page.keyboard.press('Escape');
    else {
      await anyway(page).tap();
      await expect(question(page)).toBeVisible();
      await waitOutCloseGuard(page);
      await page.keyboard.press('Escape');
    }
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };

  test(`${how}: Undo is offered again and brings the set back`, async ({ page }) => {
    await justDeleted(page, 2, 1);
    await notNow(page);
    await expect(page.getByText('Set deleted', { exact: true })).toBeVisible();
    await waitOutCloseGuard(page);
    await undo(page).tap();
    await expect(loggedRows(page)).toHaveCount(2);
    await expect.poll(async () => (await mySets(page)).length).toBe(2);
    expect(await tombstones(page)).toBe(0);
  });

  test(`${how}: the offer over, the delete is over too: a later Finish asks nothing about it`, async ({ page }) => {
    await justDeleted(page, 2, 1);
    await notNow(page);
    await expect(undo(page)).toBeVisible();
    await expect.poll(() => tombstones(page), { timeout: UNDO_MS * 3 }).toBe(0);
    await expect(undo(page)).toHaveCount(0);
    await finish(page).tap();
    await anyway(page).tap();
    await expect(page).toHaveURL(/\/done$/);
    expect(await mySets(page)).toHaveLength(1);
  });
}

test('Keep going with two sets just deleted: one Undo offers both back', async ({ page }) => {
  await justDeleted(page, 3, 2);
  await finish(page).tap();
  await left(page).getByRole('button', { name: 'Keep going' }).tap();
  await expect(page.getByText('2 sets deleted', { exact: true })).toBeVisible();
  await waitOutCloseGuard(page);
  await undo(page).tap();
  await expect(loggedRows(page)).toHaveCount(3);
  await expect.poll(async () => (await mySets(page)).length).toBe(3);
});

test('Keep going after an exercise was removed with its sets: its own Undo comes back, and puts the exercise back in its place', async ({ page }) => {
  const sets = [{ reps: 10, load: bar185 }];
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': sets, 'barbell-incline-bench-press': sets });
  await quickWith(page, [['back squat', 'Barbell Back Squat'], ['incline bench', 'Barbell Incline Bench Press']]);
  const ids = () => dbAll<{ exerciseIds: string[]; endedAt?: number }>(page, 'sessions').then((l) => l.find((s) => s.endedAt === undefined)!.exerciseIds);
  const before = await ids();
  expect(before).toEqual(['barbell-back-squat', 'barbell-incline-bench-press']);
  const workout = page.url().replace(/(#\/workout\/[^/]+).*/, '$1');
  await page.goto(`${workout}/${before[1]}`);
  await logSets(page, exerciseView(page, before[1]!), 1);
  await page.goto(`${workout}/${before[0]}`);
  const view = exerciseView(page, before[0]!);
  await logSets(page, view, 2);
  await expect(loggedRows(view)).toHaveCount(2);
  await view.getByRole('button', { name: /^More for / }).tap();
  await page.getByRole('dialog', { name: / options$/ }).getByRole('button', { name: /^Remove/ }).tap();
  await expect(page.getByTestId('toast-text')).toContainText('· 2 sets');
  await finish(page).tap();
  await left(page).getByRole('button', { name: 'Keep going' }).tap();
  await expect(page.getByTestId('toast-text')).toContainText('Removed ·');
  await waitOutCloseGuard(page);
  await undo(page).tap();
  await expect.poll(async () => (await mySets(page)).length).toBe(3);
  expect(await ids()).toEqual(before);
});

/** Every planned row done or swiped off: Finish has no "Finish anyway?" to ask first. */
async function removeRow(page: Page, n: number) {
  const view = exerciseView(page, 'barbell-back-squat');
  await loggedRows(view).last().getByTestId('set-type').tap();
  await page.getByRole('dialog', { name: 'Set type' }).getByTestId('remove-set').tap();
  await expect(loggedRows(view)).toHaveCount(n);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

for (const a of ['left from before a reload', 'whose Undo failed'] as const) {
  for (const answer of ['Keep them deleted', 'Bring them back'] as const) {
    test(`a set ${a} and one just deleted are one question, however long it is read: ${answer}`, async ({ page }) => {
      await page.addInitScript(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: [unknown, IDBValidKey?]) {
          if (window.name === 'idb-fails' && this.name === 'tombstones') throw new DOMException('boom', 'DataError');
          return put.apply(this, args);
        } as typeof put;
      });
      const view = await squat(page);
      await logSets(page, view, 3);
      await removeRow(page, 2);
      await expect.poll(() => tombstones(page)).toBe(1);
      if (a === 'whose Undo failed') {
        await page.evaluate(() => void (window.name = 'idb-fails'));
        await undo(page).tap();
        await expect(page.getByText('Could not bring that set back')).toBeVisible();
        await page.evaluate(() => void (window.name = ''));
      } else {
        await page.reload();
        await expect(loggedRows(view)).toHaveCount(2);
      }
      await removeRow(page, 1);
      await expect.poll(() => tombstones(page)).toBe(2);
      await finish(page).tap();
      await expect(question(page)).toContainText('Keep the 2 sets you deleted?');
      // Neither sentence is true of both sets.
      await expect(question(page)).not.toContainText('may have closed');
      await expect(question(page)).not.toContainText('You tapped Undo');
      await pastTheWindow(page);
      expect(await tombstones(page)).toBe(2);
      await question(page).getByRole('button', { name: answer }).tap();
      await expect(page).toHaveURL(/\/done$/);
      expect(await mySets(page)).toHaveLength(answer === 'Bring them back' ? 3 : 1);
      expect(await tombstones(page)).toBe(0);
    });
  }
}

test('the question closed, then a second set deleted, then Finish: both are asked about', async ({ page }) => {
  const view = await squat(page);
  await logSets(page, view, 3);
  await removeRow(page, 2);
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await waitOutCloseGuard(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await removeRow(page, 1);
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the 2 sets you deleted?');
  await pastTheWindow(page);
  await question(page).getByRole('button', { name: 'Keep them deleted' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('the window over before Finish: nothing is asked about the set', async ({ page }) => {
  await justDeleted(page, 2, 1);
  await expect.poll(() => tombstones(page), { timeout: UNDO_MS * 3 }).toBe(0);
  await finish(page).tap();
  await anyway(page).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(1);
});

test('Undo tapped just before Finish: the set is back and nothing is asked', async ({ page }) => {
  await justDeleted(page, 2, 1);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await finish(page).tap();
  await anyway(page).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(2);
});

test('nothing left but an older deleted set and one just deleted: Bring it back answers for the older one, then the newer is asked about', async ({ page }) => {
  await justDeleted(page, 1, 1);
  await page.reload();
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await logSets(page, view, 1);
  await removeRow(page, 0);
  await expect.poll(() => tombstones(page)).toBe(2);
  await finish(page).tap();
  await expect(question(page)).toContainText('Keep the set you deleted?');
  await expect(question(page)).toContainText('may have closed');
  await pastTheWindow(page);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect.poll(async () => (await mySets(page)).length).toBe(1);
  await expect(question(page)).toBeVisible();
  await expect(question(page)).not.toContainText('may have closed');
  expect(await tombstones(page)).toBe(1);
  await waitOutCloseGuard(page);
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(2);
});

test('a set just deleted, brought back in another open copy while this one asks: Keep it deleted leaves it there', async ({ page }) => {
  await justDeleted(page, 2, 1);
  await finish(page).tap();
  await anyway(page).tap();
  await expect(question(page)).toBeVisible();
  await waitOutCloseGuard(page);
  await backElsewhere(page);
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(page.getByText('Could not keep that set deleted')).toBeVisible();
  expect(await mySets(page)).toHaveLength(2);
  await expect(page).not.toHaveURL(/\/done$/);
});
