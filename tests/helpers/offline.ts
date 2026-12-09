// Before a test goes offline: the app has saved itself (the service worker is ready) and controls this
// page, so the chunks it loads later (screens it warms up when idle, a sheet opened offline) come from
// that copy, as on a phone. Going offline before that races the first load on a busy machine.

import { expect, type Page } from '../fixtures';

export async function offlineReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
