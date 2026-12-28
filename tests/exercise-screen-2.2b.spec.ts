import { expect, test, type Page } from './fixtures';
import { navIdle, pickExercises, usePlan, watchErrors } from './workout-helpers';
import { quietLineMax } from './helpers/lines';
import { onMobileData } from './helpers/offline';

// PLAN 2.2b: the exercise screen fills the screen, nothing hidden. Day 1 of the five day split:
// Barbell Back Squat (variant, demo, 4 sets), Machine Lying Leg Curl (exact, demo, 3 sets) and
// Decline Bench Sit Up (match none: no demo, no sure muscles).
// PLAN M17 (SPEC 20.0, board 02 and 03): no photo band on the exercise screen any more; the demo,
// the muscles and the form tips are one tap away in exercise info (the name). What the screen DOES
// is checked as before: the set line, the ⋯, the current row in the first screen, the blocked ✓
// opening the picker, the variant caveat, watch out and good for, the honest empty state, offline.

const SHOTS = 'reports/shots/2.2b';
const device = () => test.info().project.name.replace(/ /g, '-');
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${device()}-${name}.png` });
};

async function openExercise(page: Page, id: string) {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${id}`).tap();
  const view = page.getByTestId(`exercise-${id}`);
  await expect(view).toBeVisible();
  await page.waitForTimeout(400); // past the arrival guard
  await navIdle(page);
  return view;
}

/**
 * The current row and its ✓ are fully on screen without scrolling, above the space the rest bar
 * uses; on a tall phone (844 pt and up) every row is (board 02 puts the giant weight above them).
 */
async function tableInFirstScreen(page: Page) {
  const view = page.getByRole('main');
  expect(await view.evaluate((el) => el.scrollTop)).toBe(0);
  const vh = page.viewportSize()!.height;
  const rest = await view.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--rest-height')) || 0);
  const bottom = vh - rest;
  const checks = page.getByRole('list', { name: 'Sets' }).locator('[data-testid="check-current"], [data-testid="check"]');
  const n = await checks.count();
  expect(n).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < (vh >= 844 ? n : 1); i++) {
    const b = (await checks.nth(i).boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(bottom);
  }
}

const noSideScroll = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.getByRole('main').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
};

/** Exercise info (board 03), opened from the name. */
async function openInfo(page: Page, name: string) {
  await page.getByRole('button', { name: `How to do ${name}` }).tap();
  const info = page.getByTestId('exercise-info');
  await expect(info).toBeVisible();
  return info;
}

test('demo exercise: no photo band, the current row in the first screen, demo, muscles and tips in exercise info', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'barbell-back-squat');

  // (a) No hero: the name, the set line and the ⋯ on top; no picture on the exercise screen.
  await expect(view.getByTestId('ex-hero')).toHaveCount(0);
  await expect(view.locator('img, picture')).toHaveCount(0);
  await expect(view.getByRole('heading', { name: 'Barbell Back Squat' })).toBeInViewport();
  await expect(view.getByTestId('set-target')).toHaveText(/^Set 1 of 4 · 8 to 12 reps$/);
  await expect(view.getByRole('button', { name: 'More for Barbell Back Squat' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to the list' })).toBeVisible();

  // (b) The current row in the first screen; (d) no orange "Pick a weight" line, no cue line.
  await tableInFirstScreen(page);
  const status = (await view.getByTestId('set-status').boundingBox())!;
  expect(status.width * status.height).toBeLessThanOrEqual(1);
  await expect(view.getByTestId('cue-line')).toHaveCount(0);
  await expect(view.getByText('More', { exact: true })).toHaveCount(0);
  const guide = view.getByTestId('set-guide').first();
  await expect(guide).toHaveText('First time: pick a weight you could do 2 more reps with');
  expect((await guide.boundingBox())!.height).toBeLessThanOrEqual(quietLineMax(page));
  // The ✓ coach mark never covers the title.
  const coach = page.getByTestId('hint');
  if (await coach.count()) {
    const cb = (await coach.boundingBox())!;
    const title = (await view.getByRole('heading', { name: 'Barbell Back Squat' }).boundingBox())!;
    expect(cb.y).toBeGreaterThanOrEqual(title.y + title.height);
  }
  await noSideScroll(page);
  await shot(page, 'demo');

  // The disabled ✓ is clearly quieter than an enabled one, drawn solid (not dashed).
  const square = view.locator('[data-testid="check-current"] span').first();
  expect(Number(await square.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.35);
  expect(await square.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid');
  // (2) A tap on a ✓ with no weight opens the picker for that row, saying why; nothing is logged.
  const blocked = view.getByTestId('check-blocked').nth(1);
  await blocked.scrollIntoViewIfNeeded();
  const bb = (await blocked.boundingBox())!;
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const picker = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(picker).toBeVisible();
  await expect(picker.getByTestId('weight-sheet-sub')).toHaveText('Pick a weight first');
  await expect(picker).toContainText('Set 2');
  await page.waitForTimeout(350);
  await shot(page, 'blocked-tap');
  await picker.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await expect(picker.getByTestId('weight-sheet-sub')).toHaveText('This set and the ones below');
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await expect(view.getByTestId('set-row')).toHaveCount(0);

  // (c) Exercise info: the two frames side by side, the muscles (line and bodies), 2 or 3 tips.
  await view.evaluate((el) => el.scrollTo({ top: 0 }));
  const info = await openInfo(page, 'Barbell Back Squat');
  await expect(info.getByTestId('info-muscles')).toHaveText(/^Quads · /);
  const frames = info.getByTestId('info-frames').locator('figure');
  await expect(frames).toHaveCount(2);
  await expect(frames.nth(0).locator('img[alt$="start position"]')).toHaveJSProperty('complete', true);
  const card = info.getByTestId('muscle-card');
  await card.scrollIntoViewIfNeeded();
  const bodies = card.locator('svg[data-still]');
  await expect(bodies).toHaveCount(2);
  await expect(bodies.nth(0)).toHaveAttribute('data-view', 'front');
  await expect(bodies.nth(1)).toHaveAttribute('data-view', 'back');
  const tips = info.getByTestId('info-cues').locator('li');
  const count = await tips.count();
  expect(count).toBeGreaterThanOrEqual(2);
  expect(count).toBeLessThanOrEqual(3);
  // (5) The variant caveat is a quiet note above the steps, not a step.
  await expect(info.getByTestId('variant-note')).toContainText('Plan uses a wide stance');
  await expect(tips.first()).not.toContainText('Plan uses');
  // Nothing hidden behind a details sheet: watch out and good for are on the page.
  await expect(info.getByTestId('watch-out')).toBeAttached();
  await expect(info.getByTestId('good-for')).toBeAttached();
  await noSideScroll(page);
  await shot(page, 'info');
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(info).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the phone\'s Back closes exercise info and stays on the exercise', async ({ page }) => {
  const view = await openExercise(page, 'machine-lying-leg-curl');
  const info = await openInfo(page, 'Machine Lying Leg Curl');
  await page.keyboard.press('Escape');
  await expect(info).toHaveCount(0);
  await expect(view).toBeVisible();
});

test('three set exact match: the rows and ✓ fit too, its muscles and three tips in exercise info', async ({ page }) => {
  const errors = watchErrors(page);
  await openExercise(page, 'machine-lying-leg-curl');
  await tableInFirstScreen(page);
  const info = await openInfo(page, 'Machine Lying Leg Curl');
  await expect(info.getByTestId('info-muscles')).toContainText('Hamstrings');
  await expect(info.getByTestId('info-cues').locator('li')).toHaveCount(3);
  await expect(info.getByTestId('variant-note')).toHaveCount(0);
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

test('no demo: no picture, no guessed muscles, the honest empty state in exercise info', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'decline-bench-sit-up');
  await expect(view.getByTestId('ex-hero')).toHaveCount(0);
  await expect(view.locator('img, picture')).toHaveCount(0);
  await expect(view.getByTestId('ex-head')).toBeVisible();
  await expect(view.getByRole('heading', { name: 'Decline Bench Sit Up' })).toBeVisible();
  await expect(view.getByRole('button', { name: 'More for Decline Bench Sit Up' })).toBeVisible();
  await expect(view.getByTestId('muscle-card')).toHaveCount(0);
  await tableInFirstScreen(page);
  await noSideScroll(page);
  // (1) "Just you" fits its cell, never cut off.
  const cells = view.getByTestId('weight-cell');
  await expect(cells.first()).toHaveText('Just you');
  for (let i = 0; i < (await cells.count()); i++) {
    expect(await cells.nth(i).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(await cells.nth(i).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  }
  // The ✓ coach mark: its box ends above the first row's ✓, never over "+ Add set" or the first time line.
  const coach = page.getByTestId('hint');
  await expect(coach).toBeVisible();
  const cbox = (await coach.boundingBox())!;
  const check = (await view.getByTestId('check-current').boundingBox())!;
  expect(cbox.y + cbox.height).toBeLessThanOrEqual(check.y + 4);
  const add = (await view.getByRole('button', { name: '+ Add set' }).boundingBox())!;
  expect(add.y).toBeGreaterThanOrEqual(cbox.y + cbox.height);
  await shot(page, 'no-demo');
  // Nothing sure to show: exercise info is one honest empty state, never a guessed step or muscle.
  const info = await openInfo(page, 'Decline Bench Sit Up');
  await expect(info).toContainText("We only show form we're sure of.");
  await expect(info.getByTestId('muscle-card')).toHaveCount(0);
  await expect(info.getByTestId('info-cues')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('exercise info shows the start and end photos still, side by side', async ({ page }) => {
    await openExercise(page, 'machine-lying-leg-curl');
    const info = await openInfo(page, 'Machine Lying Leg Curl');
    const imgs = info.getByTestId('info-frames').locator('img');
    await expect(imgs).toHaveCount(2);
    for (const img of await imgs.all()) expect(await img.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    await shot(page, 'reduced');
  });
});

test('320 wide: nothing sideways', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone SE', 'one width floor run is enough');
  await page.setViewportSize({ width: 320, height: 568 });
  const view = await openExercise(page, 'barbell-back-squat');
  await expect(view.getByTestId('ex-hero')).toHaveCount(0);
  await noSideScroll(page);
  await view.getByTestId('log-set').scrollIntoViewIfNeeded();
  await noSideScroll(page);
  await shot(page, '320-scrolled');
});

test('320 wide: "Just you" still fits', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone SE', 'one width floor run is enough');
  await page.setViewportSize({ width: 320, height: 568 });
  const view = await openExercise(page, 'decline-bench-sit-up');
  const cell = view.getByTestId('weight-cell').first();
  await expect(cell).toHaveText('Just you');
  expect(await cell.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await cell.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  await noSideScroll(page);
  await shot(page, '320-no-demo');
});

// Gate s2: the demo photos are not precached (PLAN 2.3). Offline, a photo the phone never kept is
// not drawn at all (a failed load is a console error in WebKit): exercise info says why, honestly.
// Back online, the photos come back in exercise info, and the service worker keeps them.
test('offline with photos never kept: no broken picture, no console error @matrix', async ({ page, context }) => {
  const errors = watchErrors(page);
  await onMobileData(page); // the gym's demos are not saved ahead: these photos are truly not kept
  await page.goto('./');
  await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  try {
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
    const view = page.getByTestId('exercise-barbell-back-squat');
    await expect(view.getByTestId('ex-head')).toBeVisible();
    await expect(view.locator('img, picture')).toHaveCount(0);
    await expect(view.getByTestId('check-current')).toBeInViewport({ ratio: 1 });
    const info = await openInfo(page, 'Barbell Back Squat');
    await expect(info.getByTestId('demo-soon')).toHaveText('Photos show when you are back online');
    await expect(info.locator('img')).toHaveCount(0);
    await info.getByRole('button', { name: 'Back to workout' }).tap();
    await expect(info).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
  const info = await openInfo(page, 'Barbell Back Squat');
  const frames = info.getByTestId('info-frames');
  await expect(frames).toBeVisible();
  await expect.poll(() => frames.locator('img').evaluateAll((imgs) => imgs.length === 2 && imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open('exercise-photos')).keys()).filter((r) => r.url.includes('/ex/Barbell_Squat/')).length))
    .toBeGreaterThanOrEqual(2);
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  // Offline again after a reload: the kept photos draw from the cache, still silent.
  await context.setOffline(true);
  try {
    await page.reload();
    const again = await openInfo(page, 'Barbell Back Squat');
    await expect.poll(() => again.getByTestId('info-frames').locator('img').evaluateAll((imgs) => imgs.length > 0 && imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});
