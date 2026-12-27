// Issue 21 (the owner chose this on Dec 27): the welcome screen offers Restore a backup, so someone coming
// back restores before the questions set up a gym: exactly the backup's gyms, never a second "My Gym".
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { largestTextFor, measureFit } from './helpers/fit';
import { newPhone } from './helpers/newPhone';
import { bar185, dbAll, dbPut, seedFinished, watchErrors } from './workout-helpers';

test.use({ intake: 'fresh' });

type G = { id: string; name: string; isActive: boolean; createdAt: number };
const STORES = ['gyms', 'profile', 'sessions', 'sets', 'planState', 'runs', 'kv'];
const everything = async (page: Page) => Object.fromEntries(await Promise.all(STORES.map(async (s) => [s, await dbAll(page, s)] as const)));

const button = (page: Page) => page.getByRole('button', { name: 'Restore a backup', exact: true });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Restore backup' });

/** A first launch, on the welcome screen with its draft saved (so nothing else is still to be written). */
async function welcome(page: Page) {
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome$/);
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await expect.poll(async () => (await dbAll<{ key: string }>(page, 'kv')).some((r) => r.key === 'anygym.intakeDraft')).toBe(true);
}

/** Opens the phone's file picker from the welcome screen, the way a person does. */
async function openPicker(page: Page) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page).tap()]);
  return chooser;
}

const jsonFile = (text: string) => ({ name: 'anygym-backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });

/** The old phone: one gym "My Gym" (its own weights) and, unless `bare`, a profile and a workout; backed up from You. */
async function backupOfOldPhone(page: Page, bare = false): Promise<string> {
  await page.addInitScript(() => {
    for (const k of ['share', 'canShare']) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true });
  });
  await welcome(page);
  const gym = (await dbAll<G>(page, 'gyms'))[0]!;
  await dbPut(page, { gyms: [{ ...gym, id: 'old-gym', stackStep: 10, createdAt: 1000 }] });
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('anygym');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('gyms', 'readwrite');
          tx.objectStore('gyms').delete(id);
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    gym.id,
  );
  if (!bare) {
    await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1 }] });
    await seedFinished(page, { 'barbell-incline-bench-press': [{ reps: 10, load: bar185 }] });
  }
  await page.goto('./#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const text = readFileSync(await download.path(), 'utf8');
  await newPhone(page);
  return text;
}

test('a new phone restores from the welcome screen: one My Gym, the history, no questions', async ({ page }) => {
  const errors = watchErrors(page);
  const text = await backupOfOldPhone(page);
  const file = JSON.parse(text) as { tables: { gyms: G[]; sessions: unknown[]; sets: unknown[] } };
  expect(file.tables.gyms).toMatchObject([{ id: 'old-gym', name: 'My Gym' }]);
  expect(file.tables.sessions).toHaveLength(1);

  await welcome(page);
  expect((await dbAll<G>(page, 'gyms')).map((g) => g.id)).not.toContain('old-gym');
  await (await openPicker(page)).setFiles(jsonFile(text));
  await expect(page.getByTestId('restore-summary')).toContainText('This backup has 1 workout, 1 set, 1 gym');
  // Nothing is here to merge with or replace: one choice.
  await expect(page.getByTestId('restore-merge')).toHaveCount(0);
  await page.getByTestId('restore-new-phone').tap();

  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('tab-today')).toBeVisible();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  await expect(page.getByTestId('intake')).toHaveCount(0);
  const check = async () => {
    expect(await dbAll<G>(page, 'gyms')).toEqual(file.tables.gyms);
    expect((await dbAll<G>(page, 'gyms')).filter((g) => g.isActive)).toHaveLength(1);
    expect(await dbAll(page, 'sessions')).toEqual(file.tables.sessions);
    expect(await dbAll(page, 'sets')).toEqual(file.tables.sets);
  };
  await check();
  // And it stays that way: the next launch opens Today, with no question and no gym of its own.
  await page.goto('about:blank');
  await page.goto('./');
  await expect(page.getByTestId('tab-today')).toBeVisible();
  await expect(page.getByTestId('intake')).toHaveCount(0);
  await check();
  await page.goto('./#/history');
  await expect(page.getByTestId('history-row')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('cancelling the picker, or closing the sheet, leaves the welcome screen as it was', async ({ page }) => {
  const text = await backupOfOldPhone(page);
  await welcome(page);
  const before = await everything(page);
  const chooser = await openPicker(page);
  await chooser.element().dispatchEvent('cancel');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByTestId('welcome-restore-error')).toHaveCount(0);
  expect(await everything(page)).toEqual(before);

  await (await openPicker(page)).setFiles(jsonFile(text));
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  expect(await everything(page)).toEqual(before);
});

test('a file that cannot be used says why and creates nothing', async ({ page }) => {
  await welcome(page);
  const before = await everything(page);
  const damaged = JSON.stringify({ format: 'anygym-backup-v1', appVersion: '1', schemaVersion: 1, exportedAt: 1, tables: {} });
  for (const [text, says] of [
    ['not a backup', 'This file is not an AnyGym backup.'],
    [damaged, 'This backup is damaged. Nothing was changed.'],
    [damaged.replace('"schemaVersion":1', '"schemaVersion":9999'), 'This backup is from a newer version. Update AnyGym, then try again.'],
  ] as const) {
    await (await openPicker(page)).setFiles(jsonFile(text));
    await expect(page.getByTestId('welcome-restore-error')).toHaveText(says);
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
    expect(await everything(page)).toEqual(before);
  }
  // The questions still work, and the message goes with the screen it was about.
  await page.getByTestId('q-goal-muscle').tap();
  await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'units');
  await expect(button(page)).toHaveCount(0);
  await expect(page.getByTestId('welcome-restore-error')).toHaveCount(0);
});

test('a backup without answers or workouts keeps its one gym and goes on with the questions', async ({ page }) => {
  const text = await backupOfOldPhone(page, true);
  await welcome(page);
  await (await openPicker(page)).setFiles(jsonFile(text));
  await page.getByTestId('restore-new-phone').tap();
  await expect(page.getByText('Backup restored. A few questions are left.')).toBeVisible();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  expect((await dbAll<G>(page, 'gyms')).map((g) => g.id)).toEqual(['old-gym']);
});

test('a phone that already has a run on it is asked Merge or Replace, never wiped by one tap', async ({ page }) => {
  const text = await backupOfOldPhone(page);
  await welcome(page);
  await dbPut(page, { runs: [{ id: 'r1', startedAt: 1, endedAt: 2, type: 'easy', movingSec: 1, elapsedSec: 1, distanceM: 0, points: [], gaps: [], splits: [] }] });
  await (await openPicker(page)).setFiles(jsonFile(text));
  await expect(page.getByTestId('restore-merge')).toBeVisible();
  await expect(page.getByTestId('restore-replace')).toBeVisible();
  await expect(page.getByTestId('restore-new-phone')).toHaveCount(0);
});

test('the welcome screen still fits with Restore a backup on it @matrix', async ({ page }) => {
  await welcome(page);
  const r = await measureFit(page, { primary: page.getByTestId('intake-cta').locator('button[data-variant="primary"]') });
  expect(r.primary?.shown).toBe(true);
  expect(r.under).toEqual([]);
  // The 320 floor (568 tall) already scrolled its goals before this button; every other phone shows them all.
  if (test.info().project.name !== '320 floor') expect(r.content, `content ${r.content} in ${r.clientHeight}`).toBeLessThanOrEqual(r.clientHeight + 1);
  await expect(button(page)).toBeInViewport({ ratio: 1 });
  expect((await button(page).boundingBox())!.height).toBeGreaterThanOrEqual(48);
  const undo = await largestTextFor(page);
  await expect(button(page)).toBeInViewport({ ratio: 1 });
  expect((await measureFit(page)).under).toEqual([]);
  await undo();
});
