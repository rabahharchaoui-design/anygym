import { expect, test } from './fixtures';
import { holdFor, startRun } from './helpers/run';

test.use({ serviceWorkers: 'block', locale: 'en-GB' });

// SPEC 12.9 and 13.3: Discard must remove the run from History and failures must be recoverable.
// Report audit-audit-screen-run-20261129.md, finding 3.
test('failed run Discard keeps its summary and offers a successful retry @matrix', async ({ page, context }) => {
  await startRun(page, context);
  await holdFor(page, page.getByTestId('live-end'), 1250);
  const summary = page.getByTestId('run-summary');
  await expect(summary).toBeVisible();
  await expect(page.getByTestId('summary-discard')).toBeVisible();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.delete;
    let armed = true;
    IDBObjectStore.prototype.delete = function (key) {
      if (this.name === 'runs' && armed) {
        armed = false;
        sessionStorage.setItem('tfa-run-delete', 'failed');
        throw new DOMException('injected run delete failure', 'UnknownError');
      }
      return original.call(this, key);
    };
  });
  await page.getByTestId('summary-discard').tap();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tfa-run-delete'))).toBe('failed');
  await expect(summary, 'the summary stays open after the delete fails').toBeVisible();
  await expect(summary.getByText(/could not|couldn't|unable|failed|try again/i)).toBeVisible();
  await summary.getByRole('button', { name: /retry|try again|discard/i }).tap();
  await expect(summary).toBeHidden();
  const rows = await page.evaluate(() => new Promise<unknown[]>((resolve, reject) => {
    const request = indexedDB.open('anygym');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('runs');
      const all = tx.objectStore('runs').getAll();
      tx.oncomplete = () => { db.close(); resolve(all.result); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  expect(rows).toEqual([]);
});
