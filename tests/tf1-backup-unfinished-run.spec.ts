// TF1 decision 12 (the owner, Dec 20): a backup keeps an unfinished run. Back up with a run going,
// wipe the phone, restore: the Run tab shows the run again, paused, with Resume, as after a restart.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { live, move, startRun, wake } from './helpers/run';
import { dbAll, shotOn } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';

type RunRow = { id: string; endedAt?: number; points: unknown[] };

async function wipe(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase('anygym');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await page.reload();
}

test('back up mid run, wipe, restore with Replace: Resume shows the same run, paused, with its distance', async ({ page, context }) => {
  test.setTimeout(60_000);
  // Back up downloads the file (no share sheet).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
  });
  const r = await startRun(page, context);
  await move(r, 6);
  await wake(page);
  await page.getByTestId('live-pause').tap();
  await expect(page.getByTestId('live-resume')).toBeVisible();
  const distance = page.getByTestId('live-big-field').locator('[data-metric="distance"]');
  await expect(distance).toHaveCount(1);
  const shown = await distance.innerText();
  expect(shown).toMatch(/\d/);
  await expect.poll(async () => (await dbAll<RunRow>(page, 'runs'))[0]?.points.length ?? 0).toBeGreaterThan(5);
  const before = (await dbAll<RunRow>(page, 'runs'))[0]!;

  // Back up from Settings while the run is going (the run lives on outside the Run tab).
  await page.goto('./#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const path = await download.path();
  const file = JSON.parse(readFileSync(path, 'utf8')) as { tables: { runs: RunRow[] }; runLive?: { runId: string } };
  expect(file.tables.runs.map((x) => x.id)).toEqual([before.id]);
  expect(file.tables.runs[0]!.endedAt).toBeUndefined();
  expect(file.runLive?.runId).toBe(before.id);

  // A new phone: nothing saved, the app opened fresh, the Run tab visited first (it shows Start).
  // The app is left first: on a reload it reopens the unfinished run, and a live run would write
  // itself back after the wipe. A plain image has no app code.
  await page.reload();
  await page.goto('./icons/icon-192.png');
  await wipe(page);
  await page.goto('./#/run');
  await expect(page.getByTestId('run-start')).toBeVisible();
  expect(await dbAll(page, 'runs')).toEqual([]);

  await page.goto('./#/settings');
  await page.getByTestId('restore-file').setInputFiles(path);
  await expect(page.getByTestId('restore-summary')).toContainText('This backup has 0 workouts, 0 sets, 1 gym, 1 unfinished run, from ');
  const replace = page.getByTestId('restore-replace');
  await replace.tap();
  await replace.tap();
  await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
  await expect(page.getByTestId('toast-text')).toHaveText('Restored 0 workouts. Your unfinished run is back: open Run to resume it.');
  const restored = await dbAll<RunRow>(page, 'runs');
  expect(restored).toHaveLength(1);
  expect(restored[0]).toEqual(before);

  // Run tab: the same run, paused, Resume ready, the same distance; no Start for a second run.
  await page.goto('./#/run');
  await expect(live(page)).toBeVisible();
  await expect(page.getByTestId('live-resume')).toBeVisible();
  await expect(page.getByTestId('live-big-field').locator('[data-metric="distance"]')).toHaveText(shown);
  await expect(page.getByTestId('run-start')).toHaveCount(0);
});

/** A file holding this phone's gyms and one run not finished (schema 6 tables). */
function runOnlyFile(gyms: unknown[]): string {
  const tables: Record<string, unknown[]> = Object.fromEntries(['profile', 'gyms', 'plans', 'planDays', 'sessions', 'sets', 'runs', 'exerciseSettings', 'planState', 'orderCounters', 'submissions', 'tombstones'].map((t) => [t, []]));
  tables.gyms = gyms;
  tables.runs = [{ id: 'file-open-run', startedAt: Date.now() - 600_000, type: 'free', movingSec: 120, elapsedSec: 130, distanceM: 360, points: [[40.78, -73.97, Date.now() - 600_000, 5], [40.7803, -73.97, Date.now() - 480_000, 5]], gaps: [], splits: [] }];
  return JSON.stringify({ format: 'anygym-backup-v1', schemaVersion: 6, appVersion: '0.1.0', exportedAt: Date.now(), tables, drafts: {} });
}

test('the restore sheet and the Merge result name the unfinished run, and fit at the largest text', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page.getByTestId('restore')).toBeVisible();
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const file = runOnlyFile(await dbAll(page, 'gyms'));
  await page.getByTestId('restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  const summary = page.getByTestId('restore-summary');
  await expect(summary).toContainText(', 1 unfinished run, from ');
  await largestTextExact(page);
  const width = page.viewportSize()!.width;
  const fits = async (sel: ReturnType<Page['getByTestId']>) => {
    const box = (await sel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await sel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  };
  await fits(summary);
  await shotOn(page, 'tf1', 'restore-sheet-unfinished-run-largest-text');
  // Merge: the only new thing is the run, so never "Nothing new".
  await page.getByTestId('restore-merge').tap();
  const toast = page.getByTestId('toast-text');
  await expect(toast).toHaveText('Your unfinished run is back: open Run to resume it.');
  await largestTextExact(page);
  await fits(toast);
  await shotOn(page, 'tf1', 'restore-run-back-toast-largest-text');
  expect((await dbAll<RunRow>(page, 'runs')).map((r) => r.id)).toEqual(['file-open-run']);
});
