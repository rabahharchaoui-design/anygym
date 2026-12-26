// PLAN TF1 (Codex bug hunts Dec 23, item 3): a workout that starts after a new version was applied
// but before it takes over the page. The new service worker deletes the old version's files when it
// activates, while the page (still the old version) puts off its reload because a workout is now
// active. The workout must still log sets and Finish, offline in a gym, with nothing lost.
//
// Real service worker, real precache, two versions on one origin (helpers/twoVersions.ts). The
// moment of applying is held (the SKIP_WAITING message the app sends once it found nothing active),
// a workout is started in the UI, then the message goes: exactly the claimed order.

import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import type { WorkoutSet } from '../src/db/types';
import { makeVersions, removeVersions, serveSwitchable, type Switchable, type Versions } from './helpers/twoVersions';
import { idleScreensLoaded } from './helpers/offline';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, pickExercises, seedFinished } from './workout-helpers';

test.describe.configure({ mode: 'serial' });

let versions: Versions;
let server: Switchable;

test.beforeAll(async () => {
  if (test.info().project.name !== 'iPhone 15') return;
  versions = makeVersions();
  server = await serveSwitchable(versions.a);
});
test.afterAll(async () => {
  await server?.close();
  if (versions) removeVersions(versions);
});

const win = (page: Page, key: string) => page.evaluate((k) => (window as unknown as Record<string, unknown>)[k], key);

/** Holds the app's SKIP_WAITING message until the test lets it go, and notes the takeover. */
async function holdApply(page: Page) {
  await page.addInitScript(() => {
    // The app fetches History and records by itself once idle (ui/idleQueue.ts), which on some runs
    // beat the takeover, so "never fetched by this page" was luck. That queue waits while the phone
    // says it is offline: said here from the start, the file is never fetched ahead. The network
    // itself still works until the test cuts it (context.setOffline).
    Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => false });
    const w = window as unknown as Record<string, unknown>;
    const real = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (this: ServiceWorker, msg: unknown, ...rest: unknown[]) {
      if ((msg as { type?: string } | null)?.type === 'SKIP_WAITING' && sessionStorage.getItem('tf1-hold')) {
        w.__releaseApply = () => (real as (...a: unknown[]) => void).call(this, msg, ...rest);
        return;
      }
      return (real as (...a: unknown[]) => void).call(this, msg, ...rest);
    } as typeof real;
    navigator.serviceWorker?.addEventListener('controllerchange', () => void (w.__tookOver = true));
  });
}

/**
 * Version A controls the page; B is found and applied while idle (held there); a Quick workout with
 * Back Squat starts in that window; then B takes over and its activation deletes A's files. Marks the
 * page (`__tf1Marker`), so a reload shows. `fetchedLift`: this page had fetched History and records.
 */
async function workoutUnderTakeover(page: Page) {
  server.use(versions.a);
  await holdApply(page);

  // Version A, saved for offline use and controlling the page, its warm-ups in.
  await page.goto(server.url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await seedFinished(page, { ['barbell-back-squat']: [{ reps: 10, load: bar185 }] });
  await idleScreensLoaded(page);
  const finishA = [...versions.renamed.keys()].find((f) => /^FinishScreen-.*\.js$/.test(f))!;
  expect(finishA).toBeTruthy();

  // Version B is deployed. The app finds it, sees nothing active and applies it: held right there.
  await page.evaluate(() => sessionStorage.setItem('tf1-hold', '1'));
  server.use(versions.b);
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as Record<string, unknown>).__releaseApply), { timeout: 30_000 }).toBe('function');

  // In that window the lifter starts a workout.
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await navIdle(page);

  // What this page already fetched of version A (a screen fetched before stays in memory).
  const fetched = () => page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name.split('/').pop() ?? ''));
  const liftA = [...versions.renamed.keys()].find((f) => /^ExerciseHistory-.*\.js$/.test(f))!;
  const before = await fetched();

  // Now the new version activates and takes over the page; its activation deletes A's files.
  await page.evaluate(() => (window as unknown as { __releaseApply: () => void }).__releaseApply());
  await expect.poll(() => win(page, '__tookOver')).toBe(true);
  await expect.poll(() => page.evaluate(async (f) => !!(await caches.match(`/anygym/assets/${f}`)), finishA)).toBe(false);
  await page.evaluate(() => void ((window as unknown as Record<string, unknown>).__tf1Marker = 'same page'));
  return { view, fetchedLift: before.includes(liftA) };
}

const FAILED = 'Could not open this screen. Check your signal.';
/** Its file is gone with the old version (the bug as found): the import failure is expected. */
const missingFileErrors = () => allowConsoleErrors(/^console: ScreenLoadError: screen file could not load$/, /Importing a module script failed/, /Failed to load resource/);
const markerOrReloaded = (page: Page) => page.evaluate(() => (window as unknown as Record<string, unknown>).__tf1Marker ?? 'reloaded');

test('a workout started between applying an update and its takeover still logs and finishes offline', async ({ page, context }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone: it serves two builds on its own port');
  test.setTimeout(90_000);
  const { view, fetchedLift } = await workoutUnderTakeover(page);
  // History and records was never fetched by this page, so only the old version's server copy could serve it.
  expect(fetchedLift).toBe(false);

  // In the gym with no signal: log a set, open History and records (never fetched by this page).
  await context.setOffline(true);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await view.getByTestId('ex-info-open').tap();
  await page.getByTestId('info-lift-history').tap();
  await expect(page).toHaveURL(/#\/history\/exercise\//);
  await expect(page.getByTestId('screen-wait')).toHaveCount(0);
  const failed = page.getByText(FAILED);
  const gone = await failed.isVisible();
  // The precondition as found: the file is gone with the old version (if a later change keeps old
  // files for a live page, this line is what to update).
  expect(gone).toBe(true);
  missingFileErrors();
  // Try again reloads into the new version, offline, under the workout (TF1 fix).
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect.poll(() => markerOrReloaded(page)).toBe('reloaded');
  await expect(failed).toHaveCount(0);
  await expect(page.getByTestId('screen-wait')).toHaveCount(0);
  await expect(page.getByText('History and records').first()).toBeVisible();
  // Back to the workout (the phone's Back: one history entry), the logged set still there.
  await page.goBack();
  await expect(page).toHaveURL(/#\/workout\//);
  await expect(loggedRows(exerciseView(page, 'barbell-back-squat'))).toHaveCount(1);
  await page.getByRole('button', { name: 'Finish' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  await expect(failed).toHaveCount(0);
  await expect(page.getByTestId('finish-title')).toBeVisible({ timeout: 20_000 });

  // Nothing lost: the workout is ended with its set.
  const sessions = await dbAll<{ endedAt?: number; imported?: boolean }>(page, 'sessions');
  expect(sessions.filter((s) => !s.imported && !s.endedAt)).toHaveLength(0);
  await context.setOffline(false);
});

// Codex bug hunt Dec 23 23:36, item 3: Try again must not reload while an edit exists only in memory.
// The Edit set save is held before its journal entry is stored: its workout's lock (db/sessionLock.ts,
// Web Locks) is taken by the test, so the save waits in memory exactly as a slow one would.
test('Try again after the takeover waits for an Edit set still being saved, and never loses it', async ({ page, context }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone: it serves two builds on its own port');
  test.setTimeout(90_000);
  const { view } = await workoutUnderTakeover(page);
  const sessionId = page.url().split('#/workout/')[1]!.split('/')[0]!;
  const ownSets = async () => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => s.sessionId === sessionId);

  await context.setOffline(true);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect.poll(async () => (await ownSets()).length).toBe(1);
  const original = (await ownSets())[0]!;

  // The workout's lock is held, so the edit's journal write cannot start: it is only in memory.
  await page.evaluate(
    (name) =>
      new Promise<void>((granted) => {
        void navigator.locks.request(name, () => {
          granted();
          return new Promise<void>((release) => void ((window as unknown as Record<string, unknown>).__releaseLock = release));
        });
      }),
    `anygym-session:${sessionId}`,
  );
  await loggedRows(view).first().tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await edit.getByRole('button', { name: 'More reps' }).tap();
  await edit.getByRole('button', { name: 'Save', exact: true }).tap();
  expect(await dbAll(page, 'journal')).toHaveLength(0);

  // Meanwhile History and records is opened (never fetched by this page): its file is gone.
  await page.evaluate(() => void (location.hash = '#/history/exercise/barbell-back-squat'));
  const failed = page.getByText(FAILED);
  await expect(failed).toBeVisible();
  missingFileErrors();

  // Try again while the edit still waits: no reload. Past the short wait the screen asks again in
  // place and the same message with Try again is back, on the same page.
  const tapped = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect.poll(() => page.evaluate((t) => performance.now() - t, tapped), { timeout: 10_000 }).toBeGreaterThan(3500);
  await expect(failed).toBeVisible();
  expect(await markerOrReloaded(page)).toBe('same page');
  expect(await dbAll(page, 'journal')).toHaveLength(0);

  // The edit gets through and lands.
  await page.evaluate(() => (window as unknown as { __releaseLock: () => void }).__releaseLock());
  await expect.poll(async () => (await ownSets())[0]?.reps).toBe(original.reps! + 1);
  expect(await markerOrReloaded(page)).toBe('same page');

  // Now Try again reloads into the new version, and the edit is there.
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect.poll(() => markerOrReloaded(page)).toBe('reloaded');
  await expect(page.getByText('History and records').first()).toBeVisible();
  await expect(failed).toHaveCount(0);
  expect((await ownSets()).map((s) => s.reps)).toEqual([original.reps! + 1]);
  expect(await dbAll(page, 'journal')).toHaveLength(0);
  await page.goBack();
  await expect(page).toHaveURL(/#\/workout\//);
  await expect(loggedRows(exerciseView(page, 'barbell-back-squat'))).toHaveCount(1);
  await expect(page.getByText('Could not save that set')).toHaveCount(0);
  await context.setOffline(false);
});

// Codex bug hunt Dec 24 03:06, item 1: a change that FAILED before Try again has left the write
// queue. An Edit set whose journal write, localStorage fallback and IndexedDB copy were all refused
// exists only in this page's memory: Try again keeps the page until it is saved (or given up).
test('Try again after the takeover keeps the page while a failed Edit set is only in memory, and reloads once it is saved', async ({ page, context }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone: it serves two builds on its own port');
  test.setTimeout(90_000);
  const { view } = await workoutUnderTakeover(page);
  const sessionId = page.url().split('#/workout/')[1]!.split('/')[0]!;
  const ownSets = async () => (await dbAll<WorkoutSet>(page, 'sets')).filter((s) => s.sessionId === sessionId);

  await context.setOffline(true);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect.poll(async () => (await ownSets()).length).toBe(1);
  const original = (await ownSets())[0]!;

  // Every store refuses this change: the journal, the held copy's IndexedDB row, the localStorage fallback.
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    const put = IDBObjectStore.prototype.put;
    const setItem = Storage.prototype.setItem;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      const key = (args[0] as { key?: unknown } | null)?.key;
      if (this.name === 'journal' || (this.name === 'kv' && typeof key === 'string' && key.startsWith('anygym-mutheld:'))) throw new DOMException('injected write failure', 'UnknownError');
      return put.apply(this, args);
    };
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      if (k === 'anygym-pending-changes') throw new DOMException('injected write failure', 'QuotaExceededError');
      return setItem.call(this, k, v);
    };
    w.__storesWork = () => {
      IDBObjectStore.prototype.put = put;
      Storage.prototype.setItem = setItem;
    };
  });
  await loggedRows(view).first().tap();
  const edit = page.getByRole('dialog', { name: 'Edit set' });
  await edit.getByRole('button', { name: 'More reps' }).tap();
  await edit.getByRole('button', { name: 'Save', exact: true }).tap();
  await expect(edit.getByTestId('edit-error')).toHaveText('Could not save that. Try again.');
  await expect(edit.getByText(String(original.reps! + 1), { exact: true }).first()).toBeVisible();
  expect(await dbAll(page, 'journal')).toHaveLength(0);

  // History and records (never fetched by this page): its file is gone.
  await page.evaluate(() => void (location.hash = '#/history/exercise/barbell-back-squat'));
  const failed = page.getByText(FAILED);
  await expect(failed).toBeVisible();
  missingFileErrors();

  // Try again: the page stays, with the same message and Try again.
  const tapped = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect.poll(() => page.evaluate((t) => performance.now() - t, tapped)).toBeGreaterThan(1500);
  await expect(failed).toBeVisible();
  expect(await markerOrReloaded(page)).toBe('same page');

  // Storage works again; back on the workout the person saves the edit again and it lands.
  await page.evaluate(() => (window as unknown as { __storesWork: () => void }).__storesWork());
  await page.goBack();
  await expect(page).toHaveURL(/#\/workout\//);
  const again = exerciseView(page, 'barbell-back-squat');
  await loggedRows(again).first().tap();
  await edit.getByRole('button', { name: 'More reps' }).tap();
  await edit.getByRole('button', { name: 'Save', exact: true }).tap();
  await expect(edit).toHaveCount(0);
  await expect.poll(async () => (await ownSets())[0]?.reps).toBe(original.reps! + 1);
  expect(await markerOrReloaded(page)).toBe('same page');

  // Now Try again reloads into the new version, with the edit saved once.
  await page.evaluate(() => void (location.hash = '#/history/exercise/barbell-back-squat'));
  await expect(failed).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).tap();
  await expect.poll(() => markerOrReloaded(page)).toBe('reloaded');
  await expect(page.getByText('History and records').first()).toBeVisible();
  expect((await ownSets()).map((s) => s.reps)).toEqual([original.reps! + 1]);
  expect(await dbAll(page, 'journal')).toHaveLength(0);
  await context.setOffline(false);
});
