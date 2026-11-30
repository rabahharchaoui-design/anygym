import { expect, test } from './fixtures';
import { live, move, startRun } from './helpers/run';
import { dbAll } from './workout-helpers';

// R6: run autosave must prefer the runner's data to the re-downloadable photo cache.
// The shared fixture fails on console errors and uncaught exceptions.
test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block', locale: 'en-GB' });

test('run autosave frees photos and retries once when storage is full @matrix', async ({ page, context }) => {
  const runner = await startRun(page, context);
  await expect.poll(async () => (await dbAll(page, 'runs')).length).toBe(1);
  await page.evaluate(async () => {
    await caches.open('exercise-photos');
    const original = IDBObjectStore.prototype.put;
    let failures = 1;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'runs' && failures-- > 0) throw new DOMException('full', 'QuotaExceededError');
      return original.apply(this, args);
    };
  });
  await move(runner, 3);
  await page.clock.runFor(5000);
  await expect.poll(() => page.evaluate(() => caches.has('exercise-photos'))).toBe(false);
  await expect.poll(async () => (await dbAll<{ points: unknown[] }>(page, 'runs'))[0]?.points.length).toBeGreaterThan(1);
  await expect(live(page)).toHaveAttribute('data-status', 'running');
  await expect(page.getByText('The run could not be saved just now. AnyGym keeps trying.')).toHaveCount(0);
});

test('run autosave warns when storage remains full, then keeps trying @matrix', async ({ page, context }) => {
  const runner = await startRun(page, context);
  await expect.poll(async () => (await dbAll(page, 'runs')).length).toBe(1);
  await page.evaluate(async () => {
    await caches.open('exercise-photos');
    const original = IDBObjectStore.prototype.put;
    const w = window as unknown as { failRunWrites: boolean };
    w.failRunWrites = true;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'runs' && w.failRunWrites) throw new DOMException('full', 'QuotaExceededError');
      return original.apply(this, args);
    };
  });
  await move(runner, 2);
  await page.clock.runFor(5000);
  await expect(page.getByText('The run could not be saved just now. AnyGym keeps trying.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => caches.has('exercise-photos'))).toBe(false);
  await expect(live(page)).toHaveAttribute('data-status', 'running');
  await page.evaluate(() => { (window as unknown as { failRunWrites: boolean }).failRunWrites = false; });
  await move(runner, 2);
  await page.clock.runFor(5000);
  await expect.poll(async () => (await dbAll<{ points: unknown[] }>(page, 'runs'))[0]?.points.length).toBeGreaterThan(1);
});
