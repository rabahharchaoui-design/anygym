import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

// A waiting worker gives the UI a real update to apply without installing a service worker.
// The shared fixture checks console errors and uncaught exceptions.
test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

async function waitingUpdate(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('week-update')) return;
    const worker = Object.assign(new EventTarget(), {
      scriptURL: new URL('./sw.js', location.href).href,
      state: 'installed',
      postMessage: () => { (window as any).__updateApplied = true; },
    });
    const registration = Object.assign(new EventTarget(), {
      waiting: worker, installing: null, update: async () => undefined,
    });
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: null, register: async () => registration,
    });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
  });
}

test('a waiting update names the active workout, then applies after it ends @matrix', async ({ page }) => {
  await waitingUpdate(page);
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const session = { id: 'week-update-workout', gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: [] };
  await dbPut(page, { sessions: [session] });
  await page.evaluate(() => sessionStorage.setItem('week-update', '1'));
  await page.reload();
  const update = page.getByRole('button', { name: 'Update ready' });
  await expect(update).toBeVisible();
  await update.tap();
  await expect(page.getByText('Finish your workout first, then update.')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__updateApplied)).toBeUndefined();
  await dbPut(page, { sessions: [{ ...session, endedAt: Date.now() }] });
  await update.tap();
  await expect.poll(() => page.evaluate(() => (window as any).__updateApplied)).toBe(true);
});

