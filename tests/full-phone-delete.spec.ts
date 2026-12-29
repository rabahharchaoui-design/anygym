// A full phone whose last free space the cached pictures hold: swiping a set away and its Undo free the
// pictures and work, instead of "Could not delete that set" for good, and Finish is not blocked.
// Swapping an exercise and its Undo do the same.
import { expect, test, type Page } from './fixtures';
import { failSetWrites, setWriteFailsLeft, storageFullOnSets } from './helpers/storageFull';
import { dbAll, exerciseView, loggedRows, logSets, squat } from './workout-helpers';

const PICTURE = '/anygym/ex/full-phone-probe.webp';
const mySets = async (page: Page) => (await dbAll<{ id: string; order: number }>(page, 'sets')).filter((s) => !s.id.startsWith('seed-')).sort((a, b) => a.order - b.order);
const pictureKept = (page: Page) => page.evaluate(async (url) => !!(await caches.match(url)), PICTURE);

/** A kept picture takes the last room: the next write on the sets finds none. */
async function fillPhone(page: Page) {
  await page.evaluate(async (url) => (await caches.open('exercise-photos')).put(url, new Response('x')), PICTURE);
  expect(await pictureKept(page)).toBe(true);
  await failSetWrites(page, 1);
}

test('a set is deleted on a full phone, and its Undo brings it back', async ({ page }) => {
  await storageFullOnSets(page);
  const view = await squat(page);
  await logSets(page, view, 2);
  await expect.poll(async () => (await mySets(page)).length).toBe(2);
  const before = await mySets(page);

  await loggedRows(view).nth(1).getByRole('button', { name: /Edit$/ }).tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await expect(edit).toBeVisible();
  await fillPhone(page);
  await edit.getByRole('button', { name: 'Delete set' }).tap();
  await expect.poll(() => mySets(page)).toEqual(before.slice(0, 1));
  expect(await setWriteFailsLeft(page)).toBe(0);
  expect(await pictureKept(page)).toBe(false);
  await expect(page.getByText('Could not delete that set')).toHaveCount(0);

  await fillPhone(page);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect.poll(() => mySets(page)).toEqual(before);
  expect(await setWriteFailsLeft(page)).toBe(0);
  expect(await pictureKept(page)).toBe(false);
  await expect(loggedRows(view)).toHaveCount(2);
  await expect(page.getByText('Could not bring that set back')).toHaveCount(0);

  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page).toHaveURL(/\/done$/);
  expect(await mySets(page)).toEqual(before);
});

test('an exercise is swapped on a full phone, and its Undo puts it back', async ({ page }) => {
  await storageFullOnSets(page);
  await squat(page);
  const exercises = async () => (await dbAll<{ exerciseIds: string[]; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)!.exerciseIds;
  await page.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await page.getByTestId('replace-row').tap();
  const sheet = page.getByRole('dialog', { name: 'Replace Barbell Back Squat' });
  await sheet.getByTestId('swap-all').tap();
  const choice = sheet.getByTestId('swap-choice-Smith_Machine_Squat');
  await expect(choice).toBeVisible();

  await fillPhone(page);
  await choice.tap();
  await expect(exerciseView(page, 'Smith_Machine_Squat')).toBeVisible();
  expect(await exercises()).toEqual(['Smith_Machine_Squat']);
  expect(await setWriteFailsLeft(page)).toBe(0);
  expect(await pictureKept(page)).toBe(false);
  await expect(page.getByText('Could not swap that')).toHaveCount(0);

  await fillPhone(page);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(exerciseView(page, 'barbell-back-squat')).toBeVisible();
  expect(await exercises()).toEqual(['barbell-back-squat']);
  expect(await setWriteFailsLeft(page)).toBe(0);
  await expect(page.getByText('Could not put it back')).toHaveCount(0);
});
