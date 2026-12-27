// Before a test goes offline: the app has saved itself (the service worker is ready) and controls this
// page, so the chunks it loads later (screens it warms up when idle, a sheet opened offline) come from
// that copy, as on a phone. Going offline before that races the first load on a busy machine.

import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type Page } from '../fixtures';

export async function offlineReady(page: Page): Promise<void> {
  await swInCharge(page);
  await page.reload();
  await swInCharge(page);
}

/**
 * The same wait without the reload, for a test in the middle of a workout: the worker is ready (its copy
 * of the app is whole) and has taken this page (clientsClaim), so an offline reload is answered from it.
 */
export async function swInCharge(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);
}

/**
 * PLAN 7.3: once Today settles, the app fetches the logger, Run, Quick, History and You files in the
 * background (App.tsx). A reload while those are still on the way cancels them, and WebKit logs
 * "Importing a module script failed" on the page being left. Before a test reloads offline it waits
 * for them: importing the same files resolves when they (and what they import) are in, and the
 * app's own later fetch of each is then answered without the network.
 */
export async function idleScreensLoaded(page: Page): Promise<void> {
  await screensLoaded(page, ['WorkoutScreen', 'RunScreen', 'QuickScreen', 'HistoryScreen', 'SettingsScreen']);
}

/**
 * The same wait for every file the app warms up in the background (the tabs above, then PLAN PERF1's
 * pushed screens): going offline after it, no warm-up of the app's is on its way to be cut off.
 */
export async function warmUpsLoaded(page: Page): Promise<void> {
  await screensLoaded(page, ['WorkoutScreen', 'RunScreen', 'QuickScreen', 'HistoryScreen', 'SettingsScreen', 'HistoryDetail', 'ExerciseHistory', 'RunDetail', 'RunRecords', 'BadgesScreen', 'GymsScreen', 'GymDetail', 'EquipmentWeights']);
}

async function screensLoaded(page: Page, names: readonly string[]): Promise<void> {
  const dist = resolve(process.env.PW_DIST ?? 'dist');
  const files = readdirSync(join(dist, 'assets')).filter((f) => new RegExp(`^(${names.join('|')})-[\\w-]+\\.js$`).test(f));
  expect(files).toHaveLength(names.length);
  await page.evaluate(async (urls) => {
    await Promise.all(urls.map((u) => import(/* @vite-ignore */ u)));
  }, files.map((f) => `/anygym/assets/${f}`));
}

/** The exercise photos this phone holds, as `<folder>/<file>` (Barbell_Squat/0.webp). Read only. */
export const keptPhotos = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    if (!(await caches.has('exercise-photos'))) return [];
    return (await (await caches.open('exercise-photos')).keys()).map((r) => new URL(r.url).pathname.split('/ex/')[1]!);
  });

/** Both frames of these demos have been saved for offline by the app itself, in the background. */
export async function demosKept(page: Page, folders: readonly string[]): Promise<void> {
  const want = folders.flatMap((f) => [`${f}/0.webp`, `${f}/1.webp`]);
  const missing = async () => {
    const kept = await keptPhotos(page);
    return want.filter((w) => !kept.includes(w));
  };
  await expect.poll(missing, { timeout: 60_000, message: 'the demos were saved for offline' }).toEqual([]);
}

/** The browser says the phone is on mobile data: the app then saves only the plan's photos ahead. */
export const onMobileData = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: Object.assign(new EventTarget(), { type: 'cellular', saveData: false }) }));
