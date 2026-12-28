// Finish inside a deleted set's 5 s Undo window, with other sets logged: the set is asked about first
// ("Keep the set you deleted?"), as after a restart, and never dropped with its Undo toast.
import { expect, test, type Page } from './fixtures';
import { UNDO_MS } from '../src/lib/undoQueue';
import { waitOutCloseGuard } from './helpers/touch';
import { dbAll, loggedRows, logSets, squat, watchErrors } from './workout-helpers';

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

test('the question closed without an answer: the set waits, and the next Finish asks again', async ({ page }) => {
  await justDeleted(page, 2, 1);
  await finish(page).tap();
  await anyway(page).tap();
  await expect(question(page)).toBeVisible();
  await waitOutCloseGuard(page);
  await page.keyboard.press('Escape');
  await expect(question(page)).toHaveCount(0);
  await pastTheWindow(page);
  expect(await tombstones(page)).toBe(1);
  await finish(page).tap();
  await anyway(page).tap();
  await question(page).getByRole('button', { name: 'Bring it back' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toHaveLength(2);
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
