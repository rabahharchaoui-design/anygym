// Issue 21 (the owner chose this on Dec 27): the welcome screen offers Restore a backup, so someone coming
// back restores before the questions set up a gym: exactly the backup's gyms, never a second "My Gym".
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { largestTextFor, measureFit } from './helpers/fit';
import { newPhone } from './helpers/newPhone';
import { bar185, dbAll, dbPut, seedFinished, watchErrors } from './workout-helpers';

test.use({ intake: 'fresh' });

const FEMALE = { weight: 'lb', distance: 'mi', measure: 'in', body: 'female' };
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

/** The old phone: one gym "My Gym" (its own weights) and, unless `bare`, a profile (its questions answered with Female) and a workout; backed up from You. */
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
    await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', units: FEMALE } }] });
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
  await expect(page.getByText('Backup restored. Your gym stays as it was. A few questions are left.')).toBeVisible();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  const restored = await dbAll<G>(page, 'gyms');
  expect(restored.map((g) => g.id)).toEqual(['old-gym']);

  // The questions finished with another place, unit and kit: the restored gym is saved data, not a word of it changes.
  await page.evaluate((units) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'about', answers: { goal: 'muscle', units, experience: '3y', days: 3, minutes: 45, place: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 2, max: 20, step: 2 } } })), { ...FEMALE, weight: 'kg' });
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'about');
  await page.getByTestId('skip').tap();
  await page.getByTestId('reveal-cta').locator('button[data-variant="primary"]').tap();
  await expect(page).toHaveURL(/#\/$/);
  expect((await dbAll<{ intakeDoneAt?: number }>(page, 'profile'))[0]!.intakeDoneAt).toEqual(expect.any(Number));
  expect(await dbAll<G>(page, 'gyms')).toEqual(restored);
});

test('the muscle map draws the body from the restored profile', async ({ page }) => {
  const text = await backupOfOldPhone(page);
  await welcome(page);
  expect(await page.evaluate(() => localStorage.getItem('anygym.muscleBody'))).toBeNull();
  await (await openPicker(page)).setFiles(jsonFile(text));
  await page.getByTestId('restore-new-phone').tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  const figure = page.getByTestId('muscle-map').locator('svg[data-view]');
  await page.goto('./?dev#/dev/muscles');
  await expect(figure).toHaveAttribute('data-body', 'female');

  // You's Replace everything does the same, on a phone set to Male meanwhile.
  await page.goto('./#/settings');
  await page.getByTestId('settings-body').getByRole('radio', { name: 'Male', exact: true }).tap();
  await page.getByTestId('restore-file').setInputFiles(jsonFile(text));
  await page.getByTestId('restore-replace').tap();
  await page.getByTestId('restore-replace').tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  await expect(page.getByTestId('settings-body').getByRole('radio', { name: 'Female' })).toHaveAttribute('aria-checked', 'true');
});

/** Where the tap box of Restore lies over the words beside it, or over Continue (none: []). */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector('[data-testid="welcome-restore"]')!.getBoundingClientRect();
    const out: string[] = [];
    for (const el of document.querySelectorAll('[data-testid="intake-cta"] p, [data-testid="intake-cta"] button[data-variant="primary"]')) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = el.tagName === 'P' ? [...range.getClientRects()] : [el.getBoundingClientRect()];
      if (rects.some((r) => r.width > 0 && r.right > box.left + 0.5 && r.left < box.right - 0.5 && r.bottom > box.top + 0.5 && r.top < box.bottom - 0.5)) out.push(el.textContent!);
    }
    return out;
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
  expect(await overlaps(page), 'its tap area over other words').toEqual([]);
  const undo = await largestTextFor(page);
  expect(await overlaps(page), 'its tap area over other words, largest text').toEqual([]);
  await expect(button(page)).toBeInViewport({ ratio: 1 });
  expect((await measureFit(page)).under).toEqual([]);
  await undo();
});
