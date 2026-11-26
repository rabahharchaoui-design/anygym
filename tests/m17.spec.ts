import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, exerciseView, loggedRows, navIdle, seedFinished, usePlan, watchErrors } from './workout-helpers';
import { shot } from './helpers/auditShot';
import { largestText } from './helpers/largeText';

// PLAN M17 (SPEC 20.0): the Monolith boards over the older look. Board 02 (the workout exercise
// screen), board 03 (exercise info), board 01 (Today's type), the day list leftovers and the record
// celebration. Each test fails on the old look and passes on the new one; shots go to
// reports/monolith/m17/ at iPhone 15 Pro, iPhone SE and the 320 floor (largest text for the first three).

const DIR = 'reports/monolith/m17';
const SQUAT = 'barbell-back-squat';

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones and the 320 floor');
});

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 0.5);

/** Every visible button in the scope is a 44 pt tap at least. */
async function tapTargets(scope: Locator) {
  for (const el of await scope.locator('button:visible').all()) {
    const b = await el.boundingBox();
    if (!b || b.width === 0) continue;
    expect(b.height, `${await el.getAttribute('aria-label') ?? await el.innerText()} height`).toBeGreaterThanOrEqual(43.5);
    expect(b.width, `${await el.getAttribute('aria-label') ?? await el.innerText()} width`).toBeGreaterThanOrEqual(43.5);
  }
}

/** Today's plan day with a squat done 3 days ago (185 lb x 8 x 3), started, the squat open. */
async function openSquat(page: Page) {
  await usePlan(page);
  await seedFinished(page, { [SQUAT]: [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 3);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await expect(view).toBeVisible();
  await page.waitForTimeout(400);
  await navIdle(page);
  return view;
}

const styleOf = (l: Locator) =>
  l.evaluate((el) => {
    const s = getComputedStyle(el);
    return { border: s.borderTopStyle === 'none' ? 0 : parseFloat(s.borderTopWidth), borderStyle: s.borderTopStyle, bg: s.backgroundColor, size: parseFloat(s.fontSize), shadow: s.boxShadow, image: s.backgroundImage };
  });

for (const big of [false, true]) {
  test(`M17 board 02: the workout exercise screen${big ? ' (largest text)' : ''} @matrix`, async ({ page }) => {
    const errors = watchErrors(page);
    const view = await openSquat(page);
    if (big) await largestText(page);

    // "Exercise 1 of N" small at the top, the name large, no photo band (the demo is one tap away).
    await expect(view.getByTestId('ex-position')).toHaveText(/^Exercise \d+ of \d+$/);
    const name = view.getByRole('heading', { name: 'Barbell Back Squat' });
    await expect(name).toBeVisible();
    expect((await styleOf(name)).size).toBeGreaterThanOrEqual(30);
    await expect(view.getByTestId('ex-hero')).toHaveCount(0);
    await expect(view.locator('img')).toHaveCount(0);
    await expect(view.getByTestId('muscle-card')).toHaveCount(0);

    // The loaded bar and ONE giant weight with its unit, from the row the next ✓ logs.
    await expect(view.getByTestId('hero-bar')).toBeVisible();
    const giant = view.getByTestId('weight-hero-value');
    await expect(giant).toHaveText(/^\d+(\.\d+)?$/);
    expect((await styleOf(giant)).size).toBeGreaterThanOrEqual(64);
    await expect(view.getByTestId('weight-hero')).toContainText('lb');
    const first = view.getByTestId('set-todo').first();
    await expect(first.getByTestId('weight-cell')).toHaveText(await giant.innerText());

    // "Last time" small, from the real history only.
    await expect(view.getByTestId('set-last')).toContainText('185');
    expect((await styleOf(view.getByTestId('set-last'))).size).toBeLessThanOrEqual(big ? 19 : 15);

    // The sets as short plain lines: no column header, no last time column, no boxed check; the ✓
    // still to do is a small empty square inside a full tap.
    await expect(view.locator('[data-head]')).toBeHidden();
    const check = checkCurrent(view);
    const square = check.locator('span').first();
    const sq = (await square.boundingBox())!;
    expect(sq.width).toBeLessThanOrEqual(30);
    expect((await styleOf(square)).bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await expect(view.getByTestId('check-label')).toHaveCount(0);

    // No dashed Add set box; the ⋯ is the mark alone.
    const add = view.getByTestId('add-set');
    expect((await styleOf(add)).borderStyle).not.toBe('dashed');
    const more = view.getByRole('button', { name: 'More for Barbell Back Squat' });
    expect((await styleOf(more)).border).toBe(0);
    expect((await styleOf(more)).bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);

    // "Log set" as big words over the ice blue line.
    const log = view.getByTestId('log-set');
    await log.scrollIntoViewIfNeeded();
    await expect(log).toHaveText('Log set');
    const line = await log.evaluate((el) => { const a = getComputedStyle(el, '::after'); return { h: parseFloat(a.height), c: a.backgroundColor }; });
    expect(line.h).toBeGreaterThanOrEqual(3);
    await tapTargets(view);
    expect(await noSideScroll(page)).toBe(true);
    await view.evaluate((el) => el.scrollTo({ top: 0 }));
    await shot(page, 'workout-exercise', big ? 'large' : 'normal', 'Board 02: the squat with a last time', false, DIR);

    // One tap logs the set, the rest clock shows at the top right.
    await log.tap();
    await expect(loggedRows(view)).toHaveCount(1);
    const clock = view.getByTestId('rest-clock');
    await expect(clock).toBeVisible();
    const cb = (await clock.boundingBox())!;
    expect(cb.x).toBeGreaterThan(page.viewportSize()!.width / 2);
    // Logged: a small tick, no tinted fill.
    const done = loggedRows(view).first().locator('[data-state="logged"]');
    expect((await styleOf(done)).bg).not.toMatch(/rgba\(159, 211, 255/);
    if (!big) await shot(page, 'workout-exercise', 'logged', 'Board 02 after one Log set (rest clock)', false, DIR);

    // Everything stays reachable: the giant number opens the weight picker, the reps open the
    // stepper, the set number its type, the ⋯ the menu, Add set adds a line.
    await view.evaluate((el) => el.scrollTo({ top: 0 }));
    await view.getByTestId('weight-hero').tap();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const todo = view.getByTestId('set-todo');
    const before = await todo.count();
    await add.scrollIntoViewIfNeeded();
    await add.tap();
    await expect(todo).toHaveCount(before + 1);
    await more.tap();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`M17 board 03: exercise info${big ? ' (largest text)' : ''} @matrix`, async ({ page }) => {
    const errors = watchErrors(page);
    const view = await openSquat(page);
    if (big) await largestText(page);
    await view.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
    const info = page.getByTestId('exercise-info');
    await expect(info).toBeVisible();
    if (big) await largestText(page);
    await expect(info.getByRole('heading', { name: 'Barbell Back Squat' })).toBeVisible();
    // Muscles in one small line (from the catalog), the two frames side by side labelled Start and End.
    await expect(info.getByTestId('info-muscles')).not.toBeEmpty();
    const frames = info.getByTestId('info-frames').locator('figure');
    await expect(frames).toHaveCount(2);
    await expect(frames.locator('figcaption')).toHaveText(['Start', 'End']);
    const [a, b] = [(await frames.nth(0).boundingBox())!, (await frames.nth(1).boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    expect(b.x).toBeGreaterThan(a.x + a.width - 1);
    await expect(frames.nth(0).locator('img')).toHaveJSProperty('complete', true);
    // Numbered cues as rows between hairlines, only the catalog's own.
    const cues = info.getByTestId('info-cues').locator('li');
    expect(await cues.count()).toBeGreaterThan(0);
    expect(await cues.count()).toBeLessThanOrEqual(3);
    expect(await cues.first().evaluate((el) => parseFloat(getComputedStyle(el).borderBottomWidth))).toBeGreaterThanOrEqual(1);
    // No boxed close: "Back to workout" over the line.
    await expect(info.getByRole('button', { name: 'Close' })).toHaveCount(0);
    const back = info.getByRole('button', { name: 'Back to workout' });
    await back.scrollIntoViewIfNeeded();
    await tapTargets(info);
    expect(await noSideScroll(page)).toBe(true);
    await info.evaluate((el) => el.scrollTo({ top: 0 }));
    await shot(page, 'exercise-info', big ? 'large' : 'normal', 'Board 03: the squat info', false, DIR);
    await back.tap();
    await expect(info).toHaveCount(0);
    await expect(view).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('M17 board 03: no sure demo or cues is one honest empty state @matrix', async ({ page }) => {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  // Decline Bench Sit Up maps to nothing sure (no demo, no muscles, no catalog cues).
  await page.getByTestId('row-decline-bench-sit-up').tap();
  const view = exerciseView(page, 'decline-bench-sit-up');
  await expect(view).toBeVisible();
  await navIdle(page);
  await view.getByRole('button', { name: 'How to do Decline Bench Sit Up' }).tap();
  const info = page.getByTestId('exercise-info');
  await expect(info.getByTestId('info-frames')).toHaveCount(0);
  await expect(info.getByTestId('info-muscles')).toHaveCount(0);
  await expect(info.getByTestId('info-cues')).toHaveCount(0);
  await expect(info).toContainText("We only show form we're sure of.");
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(info).toHaveCount(0);
});
