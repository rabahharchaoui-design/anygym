// PLAN TF1 (Codex bug hunts Dec 23, item 3): a workout that starts after a new version was applied
// but before it takes over the page. The new service worker deletes the old version's files when it
// activates, while the page (still the old version) puts off its reload because a workout is now
// active. The workout must still log sets and Finish, offline in a gym, with nothing lost.
//
// Real service worker, real precache, two versions on one origin (helpers/twoVersions.ts). The
// moment of applying is held (the SKIP_WAITING message the app sends once it found nothing active),
// a workout is started in the UI, then the message goes: exactly the claimed order.

import { allowConsoleErrors, expect, test, type Page } from './fixtures';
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

/** Holds the app's SKIP_WAITING message until the test lets it go, and notes the takeover. */
async function holdApply(page: Page) {
  await page.addInitScript(() => {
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

test('a workout started between applying an update and its takeover still logs and finishes offline', async ({ page, context }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone: it serves two builds on its own port');
  test.setTimeout(90_000);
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
  await expect.poll(() => page.evaluate(() => (window as unknown as Record<string, unknown>).__tookOver === true)).toBe(true);
  await expect.poll(() => page.evaluate(async (f) => !!(await caches.match(`/anygym/assets/${f}`)), finishA)).toBe(false);
  await page.evaluate(() => void ((window as unknown as Record<string, unknown>).__tf1Marker = 'same page'));
  const diag: Record<string, unknown> = { finishFetchedBefore: before.includes(finishA), liftFetchedBefore: before.includes(liftA) };

  // In the gym with no signal: log a set, open History and records, come back, Finish.
  await context.setOffline(true);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await view.getByTestId('ex-info-open').tap();
  await page.getByTestId('info-lift-history').tap();
  await expect(page).toHaveURL(/#\/history\/exercise\//);
  const failed = page.getByText('Could not open this screen. Check your signal.');
  await expect(page.getByTestId('screen-wait')).toHaveCount(0);
  diag.liftScreenFailed = await failed.isVisible();
  diag.markerAfterLift = await page.evaluate(() => (window as unknown as Record<string, unknown>).__tf1Marker ?? null);
  console.log('TF1DIAG', JSON.stringify(diag));
  if (process.env.TF1_DIAG) {
    allowConsoleErrors(/ScreenLoadError/, /Importing a module script failed/, /Failed to load resource/);
    await failed.getByRole('button').or(page.getByRole('button', { name: 'Try again' })).first().tap();
    diag.afterTryAgain = { failed: await failed.isVisible(), marker: await page.evaluate(() => (window as unknown as Record<string, unknown>).__tf1Marker ?? null), url: page.url() };
    await page.goBack();
    await expect(page).toHaveURL(/#\/workout\//);
    diag.setsOnScreen = await loggedRows(view).count();
    await page.getByRole('button', { name: 'Finish' }).tap();
    await expect(page).toHaveURL(/\/done$/);
    await expect(failed.or(page.getByTestId('finish-title'))).toBeVisible({ timeout: 20_000 });
    diag.finishFailed = await failed.isVisible();
    diag.markerAtFinish = await page.evaluate(() => (window as unknown as Record<string, unknown>).__tf1Marker ?? null);
    diag.sessions = (await dbAll<{ endedAt?: number; id: string }>(page, 'sessions')).map((s) => [s.id.slice(0, 8), !!s.endedAt]);
    diag.sets = (await dbAll(page, 'sets')).length;
    console.log('TF1DIAG2', JSON.stringify(diag));
    return;
  }
  await expect(failed).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to workout' }).tap();
  await page.getByRole('button', { name: 'Finish' }).tap();
  await expect(page).toHaveURL(/\/done$/);
  await expect(failed).toHaveCount(0);
  await expect(page.getByTestId('finish-title')).toBeVisible({ timeout: 20_000 });

  // Nothing lost: the workout is ended with its set.
  const sessions = await dbAll<{ endedAt?: number; imported?: boolean }>(page, 'sessions');
  expect(sessions.filter((s) => !s.imported && !s.endedAt)).toHaveLength(0);
  await context.setOffline(false);
});
