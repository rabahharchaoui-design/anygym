// TF1 decision 12 (the owner, Dec 20): a backup keeps an unfinished run. Back up with a run going,
// wipe the phone, restore: the Run tab shows the run again, paused, with Resume, as after a restart.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { live, move, startRun, wake } from './helpers/run';
import { dbAll } from './workout-helpers';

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
  // Closed first (on Settings), so the run going in memory cannot write itself back after the wipe.
  await page.reload();
  await wipe(page);
  await page.goto('./#/run');
  await expect(page.getByTestId('run-start')).toBeVisible();
  expect(await dbAll(page, 'runs')).toEqual([]);

  await page.goto('./#/settings');
  await page.getByTestId('restore-file').setInputFiles(path);
  const replace = page.getByTestId('restore-replace');
  await replace.tap();
  await replace.tap();
  await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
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
