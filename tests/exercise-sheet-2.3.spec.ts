import { expect, test, type Page } from './fixtures';
import { navIdle, usePlan, watchErrors } from './workout-helpers';
import { closeFormSheet, openDemoViewer, openInfo } from './helpers/demo';

// PLAN 2.3: what each exercise shows (SPEC 4.4). Since PLAN M17 (board 03) it is all in exercise
// info, one tap from the exercise screen's name (the frames side by side, muscles, How to, Watch out,
// Good for), and a tap on a frame opens the full screen demo viewer.
// Day 1 of the five day split has a variant (Barbell Back Squat), an exact match (Machine Lying
// Leg Curl) and a match none (Decline Bench Sit Up).

const SHOTS = 'reports/shots/2.3';
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/${name}-${test.info().project.name.replace(/ /g, '-')}.png` });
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

/** The current row and its ✓ sit fully in the first screen, unscrolled (SPEC 13.5; board 02 puts the giant weight above the rows). */
async function tableOnScreen(page: Page) {
  const vh = page.viewportSize()!.height;
  await expect(page.getByTestId('check-current')).toBeVisible();
  const main = page.getByRole('main');
  expect(await main.evaluate((el) => el.scrollTop)).toBe(0);
  const check = (await page.getByTestId('check-current').boundingBox())!;
  expect(check.y + check.height).toBeLessThanOrEqual(vh);
}

// The full screen viewer: the name opens exercise info, a tap on a frame opens the viewer.
const openViewer = openDemoViewer;

test('variant: photos, the map caveat as a note, numbered cues, watch out and good for, all on the page', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'barbell-back-squat');
  await expect(view.getByTestId('cue-line')).toHaveCount(0);
  await tableOnScreen(page);
  // Exercise info: the two frames (webp with a jpg fallback), from the app's own files.
  const info = await openInfo(page, 'Barbell Back Squat');
  const frames = info.getByTestId('info-frames');
  await expect(frames.locator('[data-frame] source[type="image/webp"]')).toHaveCount(2);
  await expect(frames.locator('[data-frame] img')).toHaveCount(2);
  await expect(frames.locator('[data-frame] img').first()).toHaveAttribute('src', /ex\/Barbell_Squat\/0\.jpg\?v=[0-9a-z]+$/);
  await expect(info.getByTestId('variant-note')).toContainText('Plan uses a wide stance');
  const cues = info.getByTestId('info-cues').locator('li');
  expect(await cues.count()).toBeGreaterThanOrEqual(2);
  expect(await cues.count()).toBeLessThanOrEqual(3);
  await expect(info.getByTestId('watch-out')).toBeAttached();
  await expect(info.getByTestId('good-for')).toBeAttached();
  await expect(info.getByTestId('muscle-pair')).toBeAttached();
  await shot(page, 'collapsed-variant');

  // The viewer: no "1 / 2" counter, no dots, no Form details (nothing is left to show there).
  const viewer = await openViewer(page, 'Barbell Back Squat');
  await expect(viewer.getByText('1 / 2')).toHaveCount(0);
  await expect(viewer.getByTestId('demo-dots')).toHaveCount(0);
  await expect(viewer.getByRole('button', { name: 'Form details' })).toHaveCount(0);
  await shot(page, 'sheet-variant');
  await viewer.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(viewer).toHaveCount(0);
  await closeFormSheet(page);
  expect(errors).toEqual([]);
});

// PLAN 2.2d round 2 (P4): 1.35 s each photo with a 0.15 s fade between (a still never shows a double
// exposure); it was 1.2 s, 0.35 s, 1.2 s.
test('the crossfade timing is 1.35 s, 0.15 s, 1.35 s, 0.15 s', async ({ page }) => {
  await openExercise(page, 'machine-lying-leg-curl');
  const viewer = await openViewer(page, 'Machine Lying Leg Curl');
  const end = viewer.locator('[data-frame="1"]');
  const anim = await end.evaluate((el) => {
    const cs = getComputedStyle(el);
    const a = el.getAnimations()[0] as CSSAnimation | undefined;
    const frames = (a?.effect as KeyframeEffect | undefined)?.getKeyframes().map((k) => `${Math.round((k.computedOffset as number) * 100)}:${k.opacity}`);
    return { duration: cs.animationDuration, timing: cs.animationTimingFunction, count: cs.animationIterationCount, frames: [...new Set(frames)] };
  });
  // 3 s cycle: hidden 0 to 45% (1.35 s), fades in by 50% (0.15 s), shown to 95% (1.35 s), out by 100%.
  expect(anim).toEqual({ duration: '3s', timing: 'ease-in-out', count: 'infinite', frames: ['0:0', '45:0', '50:1', '95:1', '100:0'] });
});

test('exact: demo, muscles, cues and good for on the page', async ({ page }) => {
  const errors = watchErrors(page);
  await openExercise(page, 'machine-lying-leg-curl');
  await tableOnScreen(page);
  const info = await openInfo(page, 'Machine Lying Leg Curl');
  await expect(info.getByTestId('info-frames').locator('img')).toHaveCount(2);
  await expect(info.getByTestId('info-cues')).toContainText('Lie face down');
  await expect(info.getByTestId('info-muscles')).toContainText('Hamstrings');
  await expect(info.getByTestId('info-cues').locator('li')).toHaveCount(3);
  await expect(info.getByTestId('good-for')).toContainText('hamstrings');
  await shot(page, 'collapsed-exact');
  expect(errors).toEqual([]);
});

test('match none: the honest empty state, no photos, no muscle map, no tips', async ({ page }) => {
  const errors = watchErrors(page);
  const view = await openExercise(page, 'decline-bench-sit-up');
  await expect(view.locator('img, picture')).toHaveCount(0);
  await shot(page, 'collapsed-none');
  const sheet = await openInfo(page, 'Decline Bench Sit Up');
  await expect(sheet).toContainText("We only show form we're sure of.");
  await expect(sheet.getByTestId('info-cues')).toHaveCount(0);
  await expect(sheet.locator('img, picture')).toHaveCount(0);
  await expect(sheet.getByTestId('muscle-pair')).toHaveCount(0);
  await expect(sheet.getByTestId('muscle-map-empty')).toHaveCount(0);
  await expect(sheet.getByTestId('watch-out')).toHaveCount(0);
  await expect(sheet.getByTestId('good-for')).toHaveCount(0);
  await shot(page, 'sheet-none');
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the full screen demo shows the start photo still', async ({ page }) => {
    await openExercise(page, 'machine-lying-leg-curl');
    const viewer = await openViewer(page, 'Machine Lying Leg Curl');
    const end = viewer.locator('[data-frame="1"]');
    expect(await end.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await end.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    expect(await viewer.locator('[data-frame="0"]').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  });
});
