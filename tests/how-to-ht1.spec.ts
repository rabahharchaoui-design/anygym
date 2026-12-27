// PLAN HT1 / HOW1 (Dec 15): the How to section at the end of the in-workout exercise view.
import { mkdirSync } from 'node:fs';
import { test, expect, allowConsoleErrors, type Locator, type Page } from './fixtures';
import { dbAll, dbPut, exerciseView, loggedRows, watchErrors } from './workout-helpers';
import { largestText } from './helpers/largeText';
import { onMobileData } from './helpers/offline';

const SESSION = 'ht1-session';
// A sure demo with cues, cues with the demo G hid, a plan row with nothing sure, a demo with no cues yet.
const IDS = ['barbell-back-squat', 'deadlift', 'plank', 'Single_Leg_Glute_Bridge'];
const DIR = 'reports/monolith/ht1';

async function openExercise(page: Page, id: string) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { sessions: [{ id: SESSION, gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: IDS }] });
  await page.goto(`./#/workout/${SESSION}/${id}`);
  const view = exerciseView(page, id);
  await expect(view).toBeVisible();
  return view;
}

const shot = async (page: Page, name: string, project: string) => {
  if (process.env.SHOTS_EVIDENCE !== '1') return;
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${project.replace(/\s+/g, '-')}-${name}.png` });
};

/**
 * The section joins the page when the person scrolls it with a finger (or taps the chip): a finger's
 * touchmove on the view, then the scroll to the target.
 */
const byHand = async (view: Locator, target: Locator) => {
  await view.dispatchEvent('touchmove');
  await expect(target).toBeAttached();
  await target.scrollIntoViewIfNeeded();
};

const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('the first screen is the logger; How to waits below it and loops start and end @matrix', async ({ page }, info) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'barbell-back-squat');
  const logSet = page.getByTestId('log-set');
  const howTo = view.getByTestId('howto');
  await expect(logSet).toBeInViewport({ ratio: 1 });
  // Nothing of the section is in the first screen's page: no box, no body, no photos, until the page scrolls.
  await expect(howTo).toHaveCount(0);
  await expect(view.locator('img')).toHaveCount(0);
  const logBox = await logSet.boundingBox();
  const rowsBox = await view.getByTestId('table-area').boundingBox();
  await shot(page, '1-first-screen', info.project.name);

  // A finger starts to scroll: the section joins the page after the sets; Log set and the sets stay put.
  await view.dispatchEvent('touchmove');
  await expect(howTo).toBeAttached();
  expect(await logSet.boundingBox()).toEqual(logBox);
  expect((await view.getByTestId('table-area').boundingBox())?.y).toBeCloseTo(rowsBox!.y, 0);
  // Scrolled by hand past Log set.
  await byHand(view, howTo);
  const demo = view.getByTestId('howto-demo');
  await expect(demo).toBeVisible();
  await byHand(view, demo);
  await expect(demo).toHaveAttribute('data-playing', 'true');
  // One loop of two frames: the end frame fades in and out over the start frame.
  await expect(demo.locator('[data-frame]')).toHaveCount(2);
  const endOpacity = () => demo.locator('[data-frame="1"]').evaluate((el) => Number(getComputedStyle(el).opacity));
  await expect.poll(endOpacity, { timeout: 5000, intervals: [50] }).toBeGreaterThan(0.9);
  await expect.poll(endOpacity, { timeout: 5000, intervals: [50] }).toBeLessThan(0.1);
  const cues = view.getByTestId('howto-cues').locator('li');
  expect(await cues.count()).toBeGreaterThanOrEqual(2);
  expect(await cues.count()).toBeLessThanOrEqual(3);
  await expect(view.getByTestId('howto-muscles')).toHaveText(/\w/);
  // No muscle map or picker here: they stay on the detail page.
  await expect(view.getByTestId('muscle-card')).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, '2-how-to', info.project.name);

  // Log set stays pinned where it was; the set rows did not move.
  expect(await logSet.boundingBox()).toEqual(logBox);
  await view.evaluate((el) => el.scrollTo({ top: 0 }));
  expect((await view.getByTestId('table-area').boundingBox())?.y).toBeCloseTo(rowsBox!.y, 0);
  expect(errors).toEqual([]);
});

test('Log set still logs in one tap, More opens the detail page and Back keeps the sets @matrix', async ({ page }, info) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'Single_Leg_Glute_Bridge');
  const logSet = page.getByTestId('log-set');
  await expect(logSet).toBeVisible();
  await logSet.tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-demo')).toBeVisible();
  await byHand(view, view.getByTestId('howto-demo'));
  await shot(page, 'single-leg-glute-bridge-after', info.project.name);
  await byHand(view, view.getByTestId('howto-more'));
  await view.getByTestId('howto-more').tap();
  const detail = page.getByTestId('exercise-info');
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(detail).toHaveCount(0);
  await expect(loggedRows(view)).toHaveCount(1);
  expect(errors).toEqual([]);
});

// Issue 33: More opened the page without its "History and records" row; the exercise title had it.
test('More and the exercise title open the same info page, History and records included @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'barbell-back-squat');
  const detail = page.getByTestId('exercise-info');
  const history = detail.getByTestId('info-lift-history');
  /** The page's parts, top to bottom (the muscle picker's own words load as it scrolls into view). */
  const parts = () => detail.locator('[data-testid^="info-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));

  await view.getByTestId('ex-info-open').tap();
  await expect(history).toBeVisible();
  await expect(detail.getByTestId('muscle-card')).toBeVisible();
  const fromTitle = await parts();
  expect(fromTitle).toContain('info-lift-history');
  await detail.getByTestId('info-back').tap();
  await expect(detail).toHaveCount(0);

  await view.getByTestId('howto-chip').tap();
  await byHand(view, view.getByTestId('howto-more'));
  await view.getByTestId('howto-more').tap();
  await expect(history).toHaveCount(1);
  await expect.poll(parts).toEqual(fromTitle);
  await history.tap();
  await expect(page).toHaveURL(/#\/history\/exercise\/barbell-back-squat$/);
  expect(errors).toEqual([]);
});

/** The top of whatever is pinned over the page's foot: Log set, and the rest bar while it counts. */
const barTop = (page: Page) =>
  page.evaluate(() => Math.min(...Array.from(document.querySelectorAll<HTMLElement>('[data-log-dock], [data-testid="rest-timer"]')).filter((el) => el.offsetHeight > 0).map((el) => el.getBoundingClientRect().top)));

/** Scrolled to the very end of the page: the whole section, its last line (More) included, sits above the pinned bar. */
async function endClearsBar(page: Page, view: Locator) {
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-more')).toBeAttached();
  await view.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect.poll(() => view.evaluate((el) => Math.round(el.scrollTop + el.clientHeight - el.scrollHeight))).toBeGreaterThanOrEqual(-1);
  const more = (await view.getByTestId('howto-more').boundingBox())!;
  expect(more.y + more.height).toBeLessThanOrEqual(await barTop(page));
}

test('scrolled to the end, the whole section clears the pinned Log set, with and without the rest bar @matrix', async ({ page }, info) => {
  const view = await openExercise(page, 'Single_Leg_Glute_Bridge');
  await endClearsBar(page, view);
  await shot(page, 'single-leg-glute-bridge-end', info.project.name);
  await page.getByTestId('log-set').tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await endClearsBar(page, view);
  await shot(page, 'single-leg-glute-bridge-end-resting', info.project.name);
});

test('once in the page, the section sits right after the sets with a normal gap @matrix', async ({ page }) => {
  const view = await openExercise(page, 'Single_Leg_Glute_Bridge');
  await view.getByTestId('howto-chip').tap();
  const sets = (await view.getByTestId('table-area').boundingBox())!;
  const title = (await view.getByRole('heading', { name: 'How to' }).boundingBox())!;
  expect(title.y - (sets.y + sets.height)).toBeLessThan(48);
});

test('the How to chip scrolls to the section; a demo tap opens the full screen viewer', async ({ page }) => {
  const view = await openExercise(page, 'barbell-back-squat');
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByRole('heading', { name: 'How to' })).toBeInViewport();
  await view.getByTestId('howto-demo').getByRole('button', { name: /full screen/ }).tap();
  const viewer = page.getByTestId('demo-viewer');
  await expect(viewer).toBeVisible();
  await viewer.getByRole('button', { name: 'Close' }).tap();
  await expect(viewer).toHaveCount(0);
});

test('a hidden demo shows its cues; nothing sure is one honest line @matrix', async ({ page }, info) => {
  const errors = watchErrors(page);
  let view = await openExercise(page, 'deadlift');
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-no-demo')).toHaveText('Demo coming soon');
  await expect(view.getByTestId('howto-demo')).toHaveCount(0);
  expect(await view.getByTestId('howto-cues').locator('li').count()).toBeGreaterThanOrEqual(2);
  await expect(view.getByTestId('howto-muscles')).toBeVisible();
  await expect(view.getByTestId('howto-more')).toBeVisible();
  await noSideScroll(page);
  await shot(page, '3-cues-only', info.project.name);

  await page.goto(`./#/workout/${SESSION}/plank`);
  view = exerciseView(page, 'plank');
  await expect(view).toBeVisible();
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-empty')).toHaveText(/We only show form we're sure of/);
  await expect(view.getByTestId('howto-cues')).toHaveCount(0);
  await expect(view.getByTestId('howto-demo')).toHaveCount(0);
  await shot(page, '4-nothing', info.project.name);
  expect(errors).toEqual([]);
});

test('photos that cannot load: the cues still show, never a broken picture', async ({ page }) => {
  // Photos blocked as on Wi-Fi with no internet: the blocked loads are the point of this test.
  allowConsoleErrors(/\/ex\/[^ ]*\.(webp|jpg)/);
  await onMobileData(page); // nor may the background save fetch and keep them past the block
  await page.route(/\/ex\/.*\.(webp|jpg)/, (r) => r.abort());
  const view = await openExercise(page, 'barbell-back-squat');
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-offline')).toHaveText('Photos show when you are back online');
  expect(await view.getByTestId('howto-cues').locator('li').count()).toBeGreaterThanOrEqual(2);
});

test('largest text: the section fits the width', async ({ page }, info) => {
  const view = await openExercise(page, 'barbell-back-squat');
  await view.getByTestId('howto-chip').tap();
  await expect(view.getByTestId('howto-body')).toBeVisible();
  await largestText(page);
  await byHand(view, view.getByTestId('howto-cues'));
  await noSideScroll(page);
  await shot(page, '5-largest-text', info.project.name);
});

test.describe('Reduce Motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the start frame, still, and the chip jumps @matrix', async ({ page }, info) => {
    const view = await openExercise(page, 'barbell-back-squat');
    await view.getByTestId('howto-chip').tap();
    const demo = view.getByTestId('howto-demo');
    await expect(demo).toBeVisible();
    const end = demo.locator('[data-frame="1"]');
    expect(await end.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    // Sampled every frame for 1.5 s (two loops' worth): the end frame never shows.
    const peak = await end.evaluate(
      (el) =>
        new Promise<number>((done) => {
          let max = 0;
          const t0 = performance.now();
          const tick = () => {
            max = Math.max(max, Number(getComputedStyle(el).opacity));
            if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
            else done(max);
          };
          tick();
        }),
    );
    expect(peak).toBe(0);
    await shot(page, '6-reduce-motion', info.project.name);
  });
});
