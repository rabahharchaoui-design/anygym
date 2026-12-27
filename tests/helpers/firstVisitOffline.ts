// PLAN 7.5: a phone that opened the app ONCE, on Today, then lost signal. Nothing here opens, imports
// or fetches another screen (tests/helpers/offline.ts does, so it cannot show that the service worker's
// own copy is enough). The app is closed and opened again with no signal, as from the Home Screen: a
// new page holds no file from the visit, so every screen has to come from that copy.
import { expect, type BrowserContext, type Page } from '../fixtures';
import { PROFILE } from './quick';
import { dbAll, dbPut } from '../workout-helpers';

/** The app's own files as the opened-again page got them: from the saved copy, or not at all. */
export type AppFiles = { saved: string[]; notSaved: string[]; failed: string[] };

/**
 * Resolves when the service worker is active and its copy holds every file its own list names (Workbox
 * keeps the list in sw.js as {url, revision}): the real end of "saving for offline", not a guess at it.
 */
async function savedForOffline(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const reg = await navigator.serviceWorker.ready;
          if (reg.active?.state !== 'activated' || !navigator.serviceWorker.controller) return 'the service worker is not in charge yet';
          const list = [...(await (await fetch('/anygym/sw.js')).text()).matchAll(/url:"([^"]+)"/g)].map((m) => new URL(m[1]!, reg.scope).pathname);
          const name = (await caches.keys()).find((k) => k.includes('precache'));
          if (!name || list.length < 20) return `no saved copy (${list.length} files listed)`;
          const kept = new Set((await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname));
          const missing = list.filter((u) => !kept.has(u));
          return missing.length ? `still to save: ${missing.join(', ')}` : 'saved';
        }),
      { timeout: 30_000, message: 'the app saved itself for offline' },
    )
    .toBe('saved');
}

/** One online visit to Today and nothing else, then no signal, then the app opened again. */
export async function openedOnceThenOffline(page: Page, context: BrowserContext): Promise<{ app: Page; files: AppFiles }> {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  await dbPut(page, { profile: [PROFILE] }); // past the questions, as Quick's card needs
  await savedForOffline(page);
  expect(new URL(page.url()).hash, 'only Today was ever opened').toMatch(/^(#\/)?$/);
  await page.close();
  await context.setOffline(true);

  const app = await context.newPage();
  const files: AppFiles = { saved: [], notSaved: [], failed: [] };
  const own = (url: string) => {
    const path = new URL(url).pathname;
    return /^\/anygym\/(assets\/|index\.html$|$)/.test(path) ? path : null;
  };
  app.on('response', (r) => {
    const path = own(r.url());
    if (path) (r.fromServiceWorker() ? files.saved : files.notSaved).push(path);
  });
  app.on('requestfailed', (r) => {
    const path = own(r.url());
    if (path) files.failed.push(path);
  });
  await app.goto('./');
  await expect(app.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  return { app, files };
}

/** No "Could not open this screen" and no crash screen in place of the screen. */
export async function opened(app: Page) {
  await expect(app.getByTestId('load-error')).toHaveCount(0);
  await expect(app.getByTestId('app-error')).toHaveCount(0);
}

/** Every file came from the saved copy, `screens` (never opened online) among them. */
export function allFromSavedCopy(files: AppFiles, screens: readonly string[]) {
  expect(files.failed, 'app files that did not load offline').toEqual([]);
  expect(files.notSaved, 'app files that did not come from the saved copy').toEqual([]);
  for (const name of screens) expect(files.saved.some((f) => f.includes(`/assets/${name}-`)), `${name} came from the saved copy`).toBe(true);
}
