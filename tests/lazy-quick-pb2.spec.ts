import { readdirSync, readFileSync } from 'node:fs';
import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { openTargets, pastIntake } from './helpers/quick';
import { dbAll, quickWith } from './workout-helpers';

// PLAN PB2: Quick workout (the choose screen, the curate deck, the swipe builder) is its own file,
// out of the first download, loaded through lazyScreen like the You and Run tabs (PB1, R1). It is
// fetched quietly once the app has settled, so a tap on Today draws it at once; the service worker
// precaches it, so it opens with no signal after one visit; a file that cannot load shows the load
// error with Try again, the rest of the app keeps working, and nothing reloads under a workout.

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones');
});

const QUICK_FILE = /\/assets\/QuickScreen-[^/]+\.js$/;
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });

/** Counts every time the lazy wait page is put on screen (it should never be on a warm open). */
async function watchWait(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __waits: number };
    w.__waits = 0;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="screen-wait"]')) w.__waits++;
    }).observe(document.body, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __waits: number }).__waits);
}

test.describe('online', () => {
  test.use({ serviceWorkers: 'block' });

  test('PB2 Quick\'s file arrives on its own after the app settles; the tap on Today then draws Quick with no wait page', async ({ page }) => {
    await pastIntake(page);
    // pastIntake ends in a reload: this page's own preload is the one awaited.
    await page.waitForResponse(QUICK_FILE, { timeout: 8000 });
    // A response can arrive before the module is evaluated. Wait for Today to be idle too.
    await page.waitForLoadState('networkidle');
    const waits = await watchWait(page);
    await page.getByTestId('build-card').tap();
    await expect(openTargets(page).first()).toBeVisible();
    await expect(page).toHaveURL(/#\/quick\?min=/);
    expect(await waits()).toBe(0);
    await page.waitForFunction(() => !document.documentElement.dataset.nav);
    // Back to Today, and Quick again: still instant.
    await page.getByRole('link', { name: 'Back to Today' }).tap();
    await expect(page.getByTestId('build-card')).toBeVisible();
    await page.getByTestId('build-card').tap();
    await expect(openTargets(page).first()).toBeVisible();
    expect(await waits()).toBe(0);
  });

  test('PB2 a tap before the file is here still opens Quick: the slide waits for it, then lands whole', async ({ page }) => {
    await pastIntake(page);
    // The file is slow this time (and the quiet preload with it): the tap comes first.
    await page.route(QUICK_FILE, async (route) => {
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue().catch(() => undefined);
    });
    await page.reload();
    await page.getByTestId('build-card').tap();
    await expect(openTargets(page).first()).toBeVisible({ timeout: 10_000 });
    await page.waitForFunction(() => !document.documentElement.dataset.nav);
    await expect(page.getByTestId('screen-wait')).toHaveCount(0);
    await expect(page.getByTestId('load-error')).toHaveCount(0);
    await expect(page.getByTestId('app-error')).toHaveCount(0);
  });

  test('PB2 a Quick file that cannot load shows the load error, Today keeps working, Try again brings Quick back', async ({ page, context }) => {
    allowConsoleErrors(/assets\/QuickScreen-[^ ]+\.js/, /ScreenLoadError/);
    await pastIntake(page);
    // Blocked before this page starts: the quiet preload fails too.
    await page.route(QUICK_FILE, (route) => route.abort('internetdisconnected'));
    await page.reload();
    await page.getByTestId('build-card').tap();
    const error = page.getByTestId('load-error');
    await expect(error).toBeVisible();
    await expect(error).toContainText('Could not open this screen');
    await expect(page.getByTestId('app-error')).toHaveCount(0);
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
    // A pushed screen keeps its bar on the error: its title and the way back to Today.
    await expect(page.getByRole('heading', { level: 1, name: 'Quick workout' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Today' }).tap();
    // The rest of the app keeps working.
    await expect(page.getByTestId('build-card')).toBeVisible();
    await nav(page).getByTestId('tab-history').tap();
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await nav(page).getByTestId('tab-today').tap();
    await page.getByTestId('build-card').tap();
    await expect(error).toBeVisible();
    // Signal back, nothing active: Try again loads the page afresh on the same address.
    await page.unroute(QUICK_FILE);
    const reloaded = page.waitForEvent('load');
    await error.getByRole('button', { name: 'Try again' }).tap();
    await reloaded;
    await expect(page).toHaveURL(/#\/quick/);
    // WebKit keeps a module that failed for the life of the test page (as in PB1, R1): Quick
    // itself is checked in a fresh page.
    const fresh = await context.newPage();
    await fresh.goto('./#/quick?min=30');
    await expect(openTargets(fresh).first()).toBeVisible();
    await expect(fresh.getByTestId('load-error')).toHaveCount(0);
    await fresh.close();
  });

  test('PB2 during a workout, Try again never reloads the page: the file is asked for in place', async ({ page }) => {
    allowConsoleErrors(/assets\/QuickScreen-[^ ]+\.js/, /ScreenLoadError/);
    // Blocked from the start (the quiet preload fails too); a workout starts without Quick's file.
    await page.route(QUICK_FILE, (route) => route.abort('internetdisconnected'));
    await pastIntake(page);
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const session = (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((s) => !s.endedAt)!;
    expect(session).toBeTruthy();
    await page.reload();
    await expect(page).toHaveURL(/#\/workout\//);
    await page.evaluate(() => (window.location.hash = '#/quick?min=30'));
    const error = page.getByTestId('load-error');
    await expect(error).toBeVisible();
    // Screenshot for the item report: the error under Quick's own bar.
    if (test.info().project.name === 'iPhone 15') {
      await page.waitForTimeout(400);
      await page.screenshot({ path: test.info().outputPath('quick-load-error.png') });
    }
    let loads = 0;
    page.on('load', () => loads++);
    await error.getByRole('button', { name: 'Try again' }).tap();
    // Asked again in place (still blocked): the error comes back, the page was never reloaded.
    await expect(error).toBeVisible();
    await page.waitForTimeout(1200);
    expect(loads).toBe(0);
    await expect(page).toHaveURL(/#\/quick\?min=30/);
    expect((await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((s) => s.id === session.id)?.endedAt).toBeFalsy();
  });
});

test('PB2 Quick opens with no signal after one online visit (the service worker holds its file)', async ({ page, context }) => {
  test.setTimeout(60_000);
  await pastIntake(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByTestId('build-card').tap();
    await expect(openTargets(page).first()).toBeVisible();
    await expect(page.getByTestId('load-error')).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test('PB2 Quick\'s file is its own chunk and in the service worker precache', async () => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone is enough: it reads the build');
  const dist = process.env.PW_DIST ?? 'dist';
  const sw = readFileSync(`${dist}/sw.js`, 'utf8');
  const quick = readdirSync(`${dist}/assets`).filter((f) => /^QuickScreen-.*\.js$/.test(f));
  expect(quick).toHaveLength(1);
  expect(sw).toContain(`"assets/${quick[0]}"`);
  // Not in the first download: index.html never names it.
  expect(readFileSync(`${dist}/index.html`, 'utf8')).not.toContain(quick[0]);
});
