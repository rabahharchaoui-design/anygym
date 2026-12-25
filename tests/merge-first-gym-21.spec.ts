// Issue #21 (SPEC 9.2): back up, wipe, restore with Merge: one gym, the restored one, active, on the
// Gyms screen and the Today pill. A gym the person renamed on the new phone stays beside it.
import { expect, test, type Page } from './fixtures';
import { bar185, dbAll, dbPut, seedFinished, watchErrors } from './workout-helpers';

type G = { id: string; name: string; isActive: boolean; city?: string };

async function wipe(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase('anygym');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await page.goto('./#/history');
  await page.reload();
  await expect(page.getByText('No workouts yet')).toBeVisible();
}

/** A phone with one workout at its "My Gym" in Tokyo, backed up to a file; then the phone is wiped. */
async function backedUpAndWiped(page: Page) {
  await page.addInitScript(() => {
    for (const k of ['share', 'canShare']) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true });
  });
  await page.goto('./');
  await seedFinished(page, { 'barbell-incline-bench-press': [{ reps: 10, load: bar185 }] });
  const [gym] = await dbAll<G>(page, 'gyms');
  const kept = { ...gym!, city: 'Tokyo' };
  await dbPut(page, { gyms: [kept] });
  await page.goto('./#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const path = await download.path();
  await wipe(page);
  return { kept, path };
}

const merge = async (page: Page, path: string) => {
  await page.goto('./#/settings');
  await page.getByTestId('restore-file').setInputFiles(path);
  await page.getByTestId('restore-merge').tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  await page.goto('./#/settings/gyms');
};

test('Merge on a fresh install leaves one gym, the restored one, active', async ({ page }) => {
  const errors = watchErrors(page);
  const { kept, path } = await backedUpAndWiped(page);
  const fresh = await dbAll<G>(page, 'gyms');
  expect(fresh).toHaveLength(1);
  expect(fresh[0]!.id).not.toBe(kept.id);
  await merge(page, path);
  const rows = page.getByTestId('gyms-list').getByRole('button');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute('aria-current', 'true');
  await expect(rows).toContainText('Tokyo');
  expect(await dbAll<G>(page, 'gyms')).toEqual([kept]);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await page.goto('./#/');
  await expect(page.getByTestId('gym-pill')).toContainText('My Gym');
  expect(errors).toEqual([]);
});

test('a gym renamed on the new phone stays, active, beside the restored one', async ({ page }) => {
  const errors = watchErrors(page);
  const { kept, path } = await backedUpAndWiped(page);
  const [fresh] = await dbAll<G>(page, 'gyms');
  await page.goto(`./#/settings/gyms/${fresh!.id}`);
  await page.getByTestId('detail-name').fill('Iron House');
  await page.getByTestId('detail-name').blur();
  await expect(page.getByRole('heading', { name: 'Iron House' })).toBeVisible();
  await merge(page, path);
  await expect(page.getByTestId('gyms-list').getByRole('button')).toHaveCount(2);
  await expect(page.getByTestId(`gyms-row-${fresh!.id}`)).toHaveAttribute('aria-current', 'true');
  expect((await dbAll<G>(page, 'gyms')).find((g) => g.id === kept.id)).toEqual({ ...kept, isActive: false });
  expect(errors).toEqual([]);
});
