import { expect, test, type Page } from './fixtures';
import { live, move, startRun } from './helpers/run';

test.use({ serviceWorkers: 'block', locale: 'en-GB' });

async function saved(page: Page) {
  return page.evaluate(() => new Promise<{ rows: unknown[]; snapshot: unknown }>((resolve, reject) => {
    const open = indexedDB.open('anygym');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['runs', 'kv']);
      const rows = tx.objectStore('runs').getAll();
      const snapshot = tx.objectStore('kv').get('anygym-run-live');
      tx.oncomplete = () => { db.close(); resolve({ rows: rows.result, snapshot: snapshot.result }); };
      tx.onerror = () => reject(tx.error);
    };
  }));
}

// SPEC 13.3 and PLAN 4.3: an unfinished run returns paused after the app closes.
// Audit MAJOR: bughunt-1128-1312-tests item 2 / bughunt-1128-1328-general item 2.
test('recovery read failure blocks Start until Retry restores the unfinished run @matrix', async ({ page, context }) => {
  // PLAN 4.3; audit MAJOR recovery read failure (both item 2 reports): fixed in RUNread.
  const runner = await startRun(page, context);
  await move(runner, 5);
  await page.clock.runFor(6000);
  await expect.poll(async () => ((await saved(page)).rows[0] as { points: unknown[] })?.points.length).toBe(6);
  const before = await saved(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('tf-fail-run-read') !== 'armed') return;
    const original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'kv' && key === 'anygym-run-live' && sessionStorage.getItem('tf-fail-run-read') === 'armed') {
        sessionStorage.setItem('tf-fail-run-read', 'injected');
        throw new DOMException('injected recovery read failure', 'UnknownError');
      }
      return original.call(this, key);
    };
  });
  await page.evaluate(() => sessionStorage.setItem('tf-fail-run-read', 'armed'));
  await page.reload();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tf-fail-run-read')), { message: 'the recovery read was actually failed' }).toBe('injected');
  await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
  const start = page.getByTestId('run-start');
  await expect(start, 'Start is unavailable while recovery has failed').toHaveCount(0);
  // The app's read failure pattern (components/LoadError): plain words and Try again, at least 44 pt.
  const retry = page.getByTestId('load-error').getByRole('button', { name: 'Try again', exact: true });
  await expect(page.getByTestId('load-error')).toContainText('Could not check for a run you did not finish');
  await expect(retry).toBeVisible();
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await saved(page), 'the original run and snapshot have not been discarded or overwritten').toEqual(before);
  await retry.tap();
  await expect(live(page)).toBeVisible();
  await expect(live(page)).toHaveAttribute('data-status', 'paused');
  const after = await saved(page);
  // The same one run, its route whole. A restored run saves itself at once, and its moving time is
  // brought up to the snapshot's (a plain reload with no failure does the same), so only that may differ.
  const route = (rows: unknown[]) => rows.map((r) => { const { id, startedAt, points, distanceM } = r as Record<string, unknown>; return { id, startedAt, points, distanceM }; });
  expect(route(after.rows)).toEqual(route(before.rows));
  expect((JSON.parse((after.snapshot as { value: string }).value) as { id: string }).id)
    .toBe((before.rows[0] as { id: string }).id);
});
