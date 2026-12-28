// PLAN 7.3 (SPEC 0.4 "Everything works offline after first load"): one online load, the service
// worker takes control, then no signal at all. Golden 7 covers a reload mid-workout from the logger;
// this spec walks the rest: every tab, a workout from Today to History, an unvisited exercise's info,
// the Run tab. Every screen here is its own file since PLAN 7.3 (the logger, the drawings on Today,
// the questions): any file the precache missed fails its request below, and the test with it.
import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { idleScreensLoaded, offlineReady } from './helpers/offline';
import { openInfo, closeFormSheet } from './helpers/demo';
import { pocketSeen, live, firstFix, PARK } from './helpers/run';
import { checkCurrent, exerciseView, loggedRows, pickExercises, seedFinished, bar185, usePlan } from './workout-helpers';

/** The app's own files (scripts, styles, fonts) that failed to load: must stay empty offline. */
function watchAppFiles(page: Page): string[] {
  const failed: string[] = [];
  page.on('requestfailed', (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith('/anygym/assets/') || url.pathname === '/anygym/' || url.pathname === '/anygym/index.html') failed.push(url.pathname);
  });
  return failed;
}

// The tab and its screen's title (the Run tab's is "Run With Me").
const TABS = [
  ['Plan', 'Plan'],
  ['Run', 'Run With Me'],
  ['History', 'History'],
  ['You', 'You'],
  ['Today', 'Today'],
] as const;

// The run coach's recorded voice is not in the first download by design (vite.config.ts: the Run tab
// saves the clips in the background, PLAN 4.4); offline before that, the clip's request has no
// answer, the app catches it (hooks/voiceAudio.ts) and WebKit logs the service worker's refusal of
// that one URL. Only a voice clip's URL, in exactly those two shapes, is allowed.
const VOICE_CLIP_OFFLINE = [
  /^pageerror: no-response: no-response :: \[\{"url":"http:\/\/localhost:\d+\/anygym\/voice\/[a-z0-9_]+\.m4a\?v=\w+","error":\{\}\}\]$/,
  /^pageerror: \/localhost:\d+\/anygym\/voice\/[a-z0-9_]+\.m4a\?v=\w+\.$/,
];

test('@matrix offline after the first load: reload, every tab, a workout logged, reloaded, finished and in History', async ({ page, context }) => {
  await page.goto('./');
  await seedFinished(page, { 'barbell-incline-bench-press': [{ reps: 10, load: bar185 }] });
  await offlineReady(page);
  await idleScreensLoaded(page);
  const failed = watchAppFiles(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [tab, heading] of TABS) {
      await nav.getByRole('link', { name: tab, exact: true }).tap();
      await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
    }

    // A workout from Today, with an exercise never opened online.
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await expect(page).toHaveURL(/#\/workout\//);
    await pickExercises(page, [['incline bench', 'Barbell Incline Bench Press']]);
    const view = exerciseView(page, 'barbell-incline-bench-press');
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(1);

    // Its info page: the photos were never shown online, so either the kept copies or the honest
    // note, never a broken picture.
    const info = await openInfo(page, 'Barbell Incline Bench Press');
    const note = info.getByText('Photos show when you are back online');
    const imgs = info.getByTestId('info-frames').locator('img');
    await expect.poll(async () => (await note.isVisible()) || ((await imgs.count()) > 0 && (await imgs.evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))))).toBe(true);
    expect(await imgs.evaluateAll((all) => all.filter((i) => getComputedStyle(i).visibility !== 'hidden' && (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
    await closeFormSheet(page);

    // Mid-workout reload with no signal: the workout and its set are still there.
    await page.reload();
    await expect(view).toBeVisible();
    await expect(loggedRows(view)).toHaveCount(1);

    await page.getByRole('button', { name: 'Back to the list' }).tap();
    await page.getByRole('button', { name: 'Finish', exact: true }).tap();
    await expect(page.getByTestId('finish-sets')).toHaveText('1');
    await page.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(page).toHaveURL(/#\/$/);

    await nav.getByRole('link', { name: 'History', exact: true }).tap();
    await expect(page.getByTestId('history-row')).toHaveCount(2);
    await expect(page.getByTestId('history-row').first()).toContainText('1 set');
    await page.getByTestId('history-row').first().tap();
    await expect(page.getByText('Barbell Incline Bench Press').first()).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  expect(failed, 'app files that did not load offline').toEqual([]);
});

test('@matrix offline Run tab: says the map needs a connection, and a run still starts', async ({ page, context }) => {
  allowConsoleErrors(...VOICE_CLIP_OFFLINE);
  await pocketSeen(page);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...PARK, accuracy: 5 });
  await page.goto('./');
  await offlineReady(page);
  await idleScreensLoaded(page);
  const failed = watchAppFiles(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Run', exact: true }).tap();
    await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
    // Tiles come from another host: the honest chip, never a blank or broken map.
    await expect(page.getByTestId('map-offline')).toHaveText(/Map offline/);
    await page.getByTestId('run-start').tap();
    await expect(live(page)).toBeVisible({ timeout: 8000 });
    await firstFix(page, context);
  } finally {
    await context.setOffline(false);
  }
  expect(failed, 'app files that did not load offline').toEqual([]);
});

// PLAN 7.3: the logger is its own file now. Should it fail to arrive (no signal before the app was
// saved), the honest load error shows with a way back, and Try again brings the logger with the
// workout (WebKit keeps a failed file for the life of the page, so Try again reloads; the workout
// is saved). The service worker is off here so the blocked file is really blocked. As in
// lazy-screens-pb1: Playwright's WebKit keeps the failed file for the reloaded page too, so the
// logger itself is checked in a fresh page.
test.describe('the logger file', () => {
  test.use({ serviceWorkers: 'block' });

  test('@matrix fails once: the load error with Back to Today, Try again reloads, and the logger opens with its workout', async ({ page, context }) => {
    allowConsoleErrors(/assets\/WorkoutScreen-[^ ]+\.js/, /ScreenLoadError/);
    await page.goto('./');
    const file = /\/assets\/WorkoutScreen-[^/]+\.js$/;
    await page.route(file, (route) => route.abort('internetdisconnected'));
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    const error = page.getByTestId('load-error');
    await expect(error).toContainText('Could not open this screen');
    await expect(page.getByRole('link', { name: 'Back to Today' }).or(page.getByRole('button', { name: 'Back to Today' }))).toBeVisible();
    await expect(page.getByTestId('app-error')).toHaveCount(0);
    // The words and Try again keep the page's side margin, as every other load error (they touched the edge).
    for (const el of [error, error.getByRole('button', { name: 'Try again' }), page.getByRole('heading', { name: 'Workout' })]) {
      const b = (await el.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(20);
      expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width - 20);
    }
    const url = page.url();
    await page.unroute(file);
    const reloaded = page.waitForEvent('load');
    await error.getByRole('button', { name: 'Try again' }).tap();
    await reloaded;
    expect(page.url()).toBe(url);
    const fresh = await context.newPage();
    await fresh.goto(url);
    await expect(fresh.getByTestId('workout-title')).toBeVisible();
    await expect(fresh.getByTestId('load-error')).toHaveCount(0);
    await fresh.close();
  });
});

// Dec 26: the sheets and the page moved out of the startup file. None was opened online.
test('offline after the first load: the gym sheet, How much time today and the viewport page open from the saved copy', async ({ page, context }) => {
  await usePlan(page);
  await offlineReady(page);
  await idleScreensLoaded(page);
  const failed = watchAppFiles(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByTestId('gym-pill').first().tap();
    await expect(page.getByTestId('gym-sheet')).toBeVisible();
    await page.getByTestId('new-gym-row').tap();
    const gyms = page.getByRole('dialog', { name: 'New gym' });
    await expect(gyms.getByRole('button', { name: 'Add and switch' })).toBeVisible();
    await gyms.getByRole('button', { name: 'Close' }).tap();
    await expect(gyms).toHaveCount(0);
    await page.getByTestId('day-card-time').tap();
    await expect(page.getByRole('dialog', { name: 'How much time today?' }).getByRole('radio').first()).toBeVisible();
    await page.goto('./#/dev/viewport');
    await expect(page.getByRole('heading', { level: 1, name: 'Viewport' })).toBeVisible();
    await expect(page.getByTestId('load-error')).toHaveCount(0);
    expect(failed).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});
