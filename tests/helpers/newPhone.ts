import type { Page } from '../fixtures';

/** A new phone: nothing of the app left on it (its database and localStorage gone, the page left). */
export async function newPhone(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        localStorage.clear();
        const req = indexedDB.deleteDatabase('anygym');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await page.goto('about:blank');
}
