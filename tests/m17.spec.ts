import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, exerciseView, loggedRows, navIdle, quickWith, seedFinished, usePlan, watchErrors } from './workout-helpers';
import { DEVICE, shot as auditShot } from './helpers/auditShot';
import { largestText } from './helpers/largeText';
import { simulateSafeAreas } from './helpers/layout';

// PLAN M17 (SPEC 20.0): the Monolith boards over the older look. Board 02 (the workout exercise
// screen), board 03 (exercise info), board 01 (Today's type), the day list leftovers and the record
// celebration. Each test fails on the old look and passes on the new one; shots go to
// reports/monolith/m17/ at iPhone 15 Pro, iPhone SE and the 320 floor (largest text for the first three).

const DIR = 'reports/monolith/m17';
/** Shots only at the three judged phones (iPhone 15 Pro, iPhone SE, the 320 floor). */
const shot: typeof auditShot = (page, ...rest) => (DEVICE[test.info().project.name] || rest[6] ? auditShot(page, ...rest) : Promise.resolve());
const SQUAT = 'barbell-back-squat';

test.beforeEach(() => {
  // @pixel: the one test that also runs on Pixel 7 (M17 round 5, the toast over Log set).
  if (test.info().tags.includes('@pixel')) return;
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones and the 320 floor');
});

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 0.5);

/** Every visible button in the scope is a 44 pt tap at least (read in one pass: a toast may come and go). */
async function tapTargets(scope: Locator) {
  const small = await scope.locator('button').evaluateAll((els) =>
    els
      .map((el) => ({ el: el as HTMLElement, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden')
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ el, r }) => `${el.getAttribute('aria-label') ?? el.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(small).toEqual([]);
}


/**
 * The pinned name sits flush under the header (nothing shows above it) and no line of text is left
 * cut in half at its lower edge (PLAN M17, round 2).
 */
async function pinnedClean(view: Locator) {
  const bad = await view.evaluate((main) => {
    const pin = main.querySelector<HTMLElement>('[data-pin]');
    if (!pin || main.scrollTop === 0) return [];
    const p = pin.getBoundingClientRect();
    const m = main.getBoundingClientRect();
    const out: string[] = [];
    if (Math.abs(p.top - m.top) > 1) out.push(`pinned name top ${Math.round(p.top)} vs view top ${Math.round(m.top)}`);
    for (const el of Array.from(main.querySelectorAll<HTMLElement>('*'))) {
      if (el.children.length || pin.contains(el) || el.closest('[data-log-dock]') || !(el.textContent ?? '').trim()) continue;
      const r = el.getBoundingClientRect();
      if (r.height === 0) continue;
      if (r.top < p.bottom - 0.5 && r.bottom > p.bottom + 0.5) out.push(`"${(el.textContent ?? '').trim().slice(0, 20)}" cut at the name's edge`);
      if (r.bottom > m.top + 0.5 && Math.max(r.top, m.top) < p.top - 0.5) out.push(`"${(el.textContent ?? '').trim().slice(0, 20)}" above the pinned name`);
    }
    return out;
  });
  expect(bad).toEqual([]);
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
    test.setTimeout(120_000); // many steps, slow at the largest text on the 320 floor
    const errors = watchErrors(page);
    const view = await openSquat(page);
    if (big) await largestText(page);
    if (big && test.info().project.name === '320 floor') {
      await page.waitForTimeout(300);
      // The header stays one compact row (its type holds at any text size), the name is not pinned,
      // and the current set line with its square and Log set are wholly in the first screen.
      const clock = (await page.getByTestId('elapsed').boundingBox())!;
      const finish = (await page.getByRole('button', { name: 'Finish' }).boundingBox())!;
      expect(finish.height).toBeLessThanOrEqual(60);
      expect(clock.height).toBeLessThanOrEqual(36);
      expect(Math.abs(finish.y + finish.height / 2 - (clock.y + clock.height / 2))).toBeLessThanOrEqual(24);
      await expect(view.locator('[data-pin]')).toHaveCount(0);
      for (const part of [view.locator('[data-state="current"]'), checkCurrent(view), view.getByTestId('log-set')]) await expect(part).toBeInViewport({ ratio: 1 });
      const cur = (await view.locator('[data-state="current"]').boundingBox())!;
      expect(cur.y + cur.height).toBeLessThanOrEqual((await view.getByTestId('log-set').boundingBox())!.y + 0.5);
    }

    // "Exercise 1 of N" small at the top, the name large, no photo band (the demo is one tap away).
    await expect(view.getByTestId('ex-position')).toHaveText(/^Exercise \d+ of \d+$/);
    const name = view.getByRole('heading', { name: 'Barbell Back Squat' });
    await expect(name).toBeVisible();
    expect((await styleOf(name)).size).toBeGreaterThanOrEqual(30);
    await expect(view.getByTestId('ex-hero')).toHaveCount(0);
    // PLAN HT1: the How to section's loop lives below the first screen, past Log set; no photo above it.
    await expect(view.locator('img:not([data-testid="howto"] img)')).toHaveCount(0);
    await expect(view.getByTestId('muscle-card')).toHaveCount(0);

    // The loaded bar and ONE giant weight with its unit, from the row the next ✓ logs.
    // (A short screen, 700 pt tall or less, keeps the room for the set lines: the number alone.)
    // PLAN M17f: the drawing shows above 800 pt tall (was 700: the pinned Log set took its room).
    if (page.viewportSize()!.height > 800) await expect(view.getByTestId('hero-bar')).toBeVisible();
    else await expect(view.getByTestId('hero-bar')).toHaveCount(0);
    const giant = view.getByTestId('weight-hero-value');
    await expect(giant).toHaveText(/^\d+(\.\d+)?$/);
    expect((await styleOf(giant)).size).toBeGreaterThanOrEqual(56);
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
    // The first time tip is one small plain line of words: no bubble, no arrow.
    const tip = page.locator('[data-hint="setCard"]');
    if (await tip.count()) {
      const ts = await styleOf(tip);
      expect(ts.bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
      expect(ts.border).toBe(0);
      expect(await tip.evaluate((el) => getComputedStyle(el, '::after').display)).toBe('none');
    }

    // No dashed Add set box; the ⋯ is the mark alone.
    const add = view.getByTestId('add-set');
    expect((await styleOf(add)).borderStyle).not.toBe('dashed');
    const more = view.getByRole('button', { name: 'More for Barbell Back Squat' });
    expect((await styleOf(more)).border).toBe(0);
    expect((await styleOf(more)).bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);

    // "Log set" as big words over the ice blue line.
    // "Log set" is the anchor: pinned at the bottom, in the first screen without any scroll.
    const log = view.getByTestId('log-set');
    await expect(log).toHaveText('Log set');
    // (At the largest text the view has scrolled itself to keep the current line in sight.)
    if (!big) expect(await view.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(log).toBeInViewport({ ratio: 1 });
    const line = await log.evaluate((el) => { const a = getComputedStyle(el, '::after'); return { h: parseFloat(a.height), c: a.backgroundColor }; });
    expect(line.h).toBeGreaterThanOrEqual(3);
    await tapTargets(view);
    expect(await noSideScroll(page)).toBe(true);
    await view.evaluate((el) => el.scrollTo({ top: 0 }));
    await shot(page, 'workout-exercise', big ? 'large' : 'normal', 'Board 02: the squat with a last time', false, DIR);

    // One tap logs the set, the rest clock shows at the top right.
    await log.tap();
    await expect(loggedRows(view)).toHaveCount(1);
    // With the rest bar up it stays in view, above the bar.
    await expect(page.getByTestId('rest-timer')).toBeVisible();
    await page.waitForTimeout(400);
    await pinnedClean(view);
    // The rest bar is flat (PLAN M17): no ring, −15, +15 and Skip as words with no box, a 44 pt tap each.
    const restBar = page.getByTestId('rest-timer');
    await expect(restBar.locator('svg circle')).toHaveCount(0);
    for (const b of await restBar.getByRole('button').all()) {
      const st = await styleOf(b);
      expect(st.bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
      expect(st.border).toBe(0);
      const bb = (await b.boundingBox())!;
      expect(Math.min(bb.width, bb.height)).toBeGreaterThanOrEqual(44);
    }
    await page.waitForTimeout(400);
    await expect(log).toBeInViewport({ ratio: 1 });
    expect((await log.boundingBox())!.y + (await log.boundingBox())!.height).toBeLessThanOrEqual((await page.getByTestId('rest-timer').boundingBox())!.y + 0.5);
    const clock = view.getByTestId('rest-clock-top');
    await expect(clock).toBeVisible();
    const cb = (await clock.boundingBox())!;
    expect(cb.x).toBeGreaterThan(page.viewportSize()!.width / 2);
    // Logged: a small tick, no tinted fill.
    const done = loggedRows(view).first().locator('[data-state="logged"]');
    expect((await styleOf(done)).bg).not.toMatch(/rgba\(159, 211, 255/);
    // "New best" (9 beats last time's 8) is small ice blue words: no fill, no box.
    const best = loggedRows(view).first().getByTestId('pr-badge').locator('span').first();
    await expect(best).toHaveText(/New\s*best/);
    const bs = await best.evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, color: s.color, border: parseFloat(s.borderTopWidth) || 0 }; });
    expect(bs.bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(bs.color).toBe('rgb(159, 211, 255)');
    expect(bs.border).toBe(0);
    if (!big) await shot(page, 'workout-exercise', 'logged', 'Board 02 after one Log set (rest clock)', false, DIR);

    // Everything stays reachable: the giant number opens the weight picker, the reps open the
    // stepper, the set number its type, the ⋯ the menu, Add set adds a line.
    await page.getByRole('button', { name: 'Skip', exact: true }).tap();
    await expect(page.getByTestId('rest-timer')).toHaveCount(0);
    // Between the pinned name and the pinned Log set (at the largest text on a small phone the page scrolls).
    await view.getByTestId('weight-hero').evaluate((el) => el.scrollIntoView({ block: 'center' }));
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
    await page.waitForTimeout(400); // the page's arrival spring has settled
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

for (const big of [false, true]) {
  test(`M17 board 01: Today's type${big ? ' (largest text)' : ''} @matrix`, async ({ page }) => {
    const errors = watchErrors(page);
    await usePlan(page);
    // The "Plan saved" toast scrolls Today's cards clear of it; it goes, and the page is read from its top.
    await page.waitForTimeout(4500);
    await page.evaluate(() => document.querySelectorAll<HTMLElement>('*').forEach((e) => e.scrollTop > 0 && e.scrollTo({ top: 0 })));
    if (big) await largestText(page);
    const title = page.getByRole('heading', { name: 'Today', level: 1 });
    // "Today" about twice as tall as the old ordinary title (34 pt).
    expect((await styleOf(title)).size).toBeGreaterThanOrEqual(64);
    // The gym as a small outlined label under the title, at the left; no fill.
    const gym = page.getByTestId('gym-pill');
    const [tb, gb] = [(await title.boundingBox())!, (await gym.boundingBox())!];
    expect(gb.y).toBeGreaterThanOrEqual(tb.y + tb.height - 4);
    expect(Math.abs(gb.x - tb.x)).toBeLessThan(8);
    const face = gym.locator('span').first();
    expect((await styleOf(face)).bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect((await styleOf(face)).border).toBeGreaterThanOrEqual(1);
    // The day name very large and flush left with the title.
    const day = page.getByTestId('day-card-title');
    const name = day.locator(':scope > span').nth(1);
    await expect(name).toContainText('Legs');
    expect((await styleOf(name)).size).toBeGreaterThanOrEqual(32);
    expect(Math.abs((await name.boundingBox())!.x - tb.x)).toBeLessThan(8);
    // The rotation as one line of words, no squares.
    await expect(page.getByTestId('week-words')).toHaveText(/ · Day \d+ of \d+/);
    await expect(page.locator('[data-testid^="week-day-"] [class*="pipMark"]').first()).toBeHidden();
    await tapTargets(page.locator('main'));
    expect(await noSideScroll(page)).toBe(true);
    await shot(page, 'today', big ? 'large' : 'normal', 'Board 01: Today with a plan', false, DIR);
    expect(errors).toEqual([]);
  });
}

test('M17 day list: no boxed tiles, no rings, Start as words at the left over the line @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  const list = page.getByRole('list', { name: 'Exercises' });
  await expect(list).toBeVisible();
  // The warm up stretches have no sure photo: no boxed square with an equipment glyph.
  for (const t of await list.locator('[data-testid="thumb"]:not([data-photo])').all()) await expect(t).toBeHidden();
  // No round status rings on rows still to do.
  await expect(list.locator('svg circle:visible')).toHaveCount(0);
  const start = page.getByTestId('start-next');
  await expect(start.locator('svg')).toHaveCount(0);
  const sb = (await start.boundingBox())!;
  const label = (await start.locator('span').first().boundingBox())!;
  expect(label.x - sb.x).toBeLessThan(4);
  expect(sb.width).toBeGreaterThan(page.viewportSize()!.width * 0.8);
  expect((await styleOf(start)).size).toBeGreaterThanOrEqual(24);
  expect(await noSideScroll(page)).toBe(true);
  await shot(page, 'day-list', 'normal', 'Day list after Start', false, DIR);
  expect(errors).toEqual([]);
});

test('M17 record celebration: flat graphite, no glow, "+90 lb" as small ice blue words @matrix', async ({ page }) => {
  await page.goto('./');
  await seedFinished(page, { [SQUAT]: [{ reps: 5, load: bar185 }] }, 5);
  await seedFinished(page, { [SQUAT]: [{ reps: 5, load: { ...bar185, total: 275, perSide: [45, 45, 25] } }] }, 0);
  const sessions = await page.evaluate(() => new Promise<string[]>((r) => { const q = indexedDB.open('anygym'); q.onsuccess = () => { const t = q.result.transaction('sessions').objectStore('sessions').getAllKeys(); t.onsuccess = () => { q.result.close(); r(t.result as string[]); }; }; }));
  const id = sessions.sort().at(-1)!;
  await page.goto(`./#/workout/${id}/done`);
  // PLAN M18b: the old celebration block is gone; the record is a New PR row on the finish screen
  // (flat graphite, no glow) with "+90 lb" as small ice blue words beside a chevron.
  const row = page.getByTestId('finish-pr');
  await row.scrollIntoViewIfNeeded();
  await expect(row).toBeVisible();
  const plusWords = row.getByTestId('finish-pr-plus');
  await expect(plusWords).toHaveText('+90 lb');
  const flat = await styleOf(row);
  expect(flat.image).toBe('none');
  expect(flat.shadow).toBe('none');
  const plus = await styleOf(plusWords);
  expect(plus.bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(plus.border).toBe(0);
  expect(plus.size).toBeLessThan((await styleOf(row.locator('[class*="prHero"]'))).size);
  await shot(page, 'record', 'normal', 'The record celebration (squat +90 lb)', false, DIR, 250);
});

// The Home Screen app on an iPhone 15 Pro: 393 x 852 with the safe areas (59 top, 34 bottom), as the
// board is drawn. The bar drawing, the giant weight, the current line and Log set all in the first screen.
test('M17 board 02 at the Home Screen size (iPhone 15 Pro, 393 x 852)', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one run at the Home Screen size');
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await simulateSafeAreas(page, { top: 59, bottom: 34, left: 0, right: 0 });
  const view = await openSquat(page);
  expect(await view.evaluate((el) => el.scrollTop)).toBe(0);
  for (const part of [view.getByTestId('hero-bar'), view.getByTestId('weight-hero'), view.locator('[data-state="current"]'), view.getByTestId('log-set')]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  // The bar drawing is flat (board 02): no gradient, pattern or shadow; the plates white and greys.
  const bar = view.getByTestId('hero-bar');
  await expect(bar.locator('linearGradient, radialGradient, pattern, ellipse, filter')).toHaveCount(0);
  const fills = await bar.locator('[data-plate] rect').evaluateAll((els) => els.map((e) => e.getAttribute('fill') ?? ''));
  for (const f of fills.filter((x) => x.startsWith('#'))) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
    expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!), `plate fill ${f} is a grey`).toBeLessThanOrEqual(16);
  }
  const bottom = 852 - 34;
  expect((await view.getByTestId('log-set').boundingBox())!.y + (await view.getByTestId('log-set').boundingBox())!.height).toBeLessThanOrEqual(bottom + 0.5);
  await shot(page, 'workout-exercise', 'normal', 'Board 02 at the Home Screen size', false, DIR, 700, 'iPhone-15-Pro-home');
  // Logged, with the rest bar and a New best line: Log set and the current line still in view above the bar.
  await view.getByTestId('log-set').tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await page.waitForTimeout(400);
  const rest = (await page.getByTestId('rest-timer').boundingBox())!;
  for (const part of [view.locator('[data-state="current"]'), view.getByTestId('log-set')]) {
    const b = (await part.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(rest.y + 0.5);
  }
  await expect(loggedRows(view).first().getByTestId('pr-badge')).toBeVisible();
  await pinnedClean(view);
  await shot(page, 'workout-exercise', 'logged', 'Board 02 at the Home Screen size, after one Log set', false, DIR, 700, 'iPhone-15-Pro-home');
  expect(errors).toEqual([]);
});

// PLAN M17c: the view opens at the top when everything fits (SPEC 13.5: the name, the next target,
// the reps and Log set on one screen, no scroll), for a pin stack with added weight and a plate
// machine, at iPhone 15, the Home Screen size (393 x 852), iPhone SE and the 320 floor.
for (const kind of ['stack', 'plates'] as const) {
  for (const home of [false, true]) {
    test(`M17 first screen with a ${kind === 'stack' ? 'pin stack and added weight' : 'plate machine'}${home ? ' at the Home Screen size' : ''}: opens at the top, nothing scrolled @matrix`, async ({ page }) => {
      if (home) {
        test.skip(test.info().project.name !== 'iPhone 15', 'one run at the Home Screen size');
        await page.setViewportSize({ width: 393, height: 852 });
      }
      await quickWith(page, [['leg press', 'Leg Press']]);
      const card = exerciseView(page, 'leg-press');
      await expect(card).toBeVisible();
      // The arrival guard is not a layout overlay; a tap during it only makes the test retry and scroll.
      await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
      if (kind === 'stack') {
        await card.getByRole('button', { name: 'More for Leg Press' }).tap();
        await page.getByRole('dialog', { name: 'Leg Press options' }).getByRole('button', { name: /Loaded with/ }).tap();
        await page.getByRole('dialog', { name: 'How do you load this?' }).getByRole('button', { name: /Machine with a pin/ }).tap();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await card.getByTestId('weight-cell').first().dispatchEvent('click'); // no harness scroll (see codex-se-offline-drafts)
        const picker = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
        await picker.getByRole('radio', { name: 'Pin at 15 lb', exact: true }).tap();
        await picker.getByRole('button', { name: 'Add weight', exact: true }).tap();
        const added = page.getByRole('group', { name: 'Added weight on the pin', exact: true });
        await added.getByRole('button', { name: '2', exact: true }).tap();
        await added.getByRole('button', { name: '5', exact: true }).tap();
        await page.getByRole('dialog', { name: 'Add weight', exact: true }).getByRole('button', { name: 'Done', exact: true }).tap();
        await picker.getByRole('button', { name: 'Done', exact: true }).tap();
      } else {
        await card.getByTestId('weight-cell').first().dispatchEvent('click'); // no harness scroll (see codex-se-offline-drafts)
        const picker = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
        await picker.getByRole('button', { name: 'Set starting weight' }).tap();
        await page.getByRole('dialog', { name: 'Starting weight' }).getByRole('button', { name: 'Plates only', exact: true }).tap();
        await picker.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
        await picker.getByRole('button', { name: 'Done', exact: true }).tap();
      }
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.waitForTimeout(500);
      const parts = [card.getByRole('heading', { name: 'Leg Press' }), card.getByTestId('set-target'), card.locator('[data-state="current"]'), checkCurrent(card), card.getByTestId('log-set')];
      // The app opens and stays at the top (main.scrollTop 0), and the "Set 1 of N" line is wholly
      // below the name. SPEC 13.5: the name, the next target, the current line with its square and
      // Log set, all on screen with no scroll by hand, the line wholly above Log set.
      expect(await card.evaluate((el) => el.scrollTop), 'the view opens at the top').toBe(0);
      const name = (await card.getByRole('heading', { name: 'Leg Press' }).boundingBox())!;
      const target = (await card.getByTestId('set-target').boundingBox())!;
      expect(target.y).toBeGreaterThanOrEqual(name.y + name.height - 0.5);
      for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
      const cur = (await card.locator('[data-state="current"]').boundingBox())!;
      expect(cur.y + cur.height).toBeLessThanOrEqual((await card.getByTestId('log-set').boundingBox())!.y + 0.5);
    });
  }
}

// M17 round 5 (4): the "Set removed / Undo" toast rests above the pinned Log set block and the rest bar,
// never over Log set, the rest bar or the current set line; Undo and Log set both take a tap while it shows.
test('M17 the Undo toast never covers Log set, the rest bar or the current line @pixel', async ({ page }) => {
  test.skip(!['iPhone 15', 'iPhone SE', '320 floor', 'Pixel 7'].includes(test.info().project.name), 'SE, 15, the 320 floor and Pixel 7');
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const view = await openSquat(page);
  await view.getByTestId('log-set').tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await page.waitForTimeout(400);
  const todo = await view.getByTestId('set-todo').count();
  await view.getByTestId('set-todo').last().getByTestId('set-type').tap();
  const menu = page.getByRole('dialog', { name: 'Set type' });
  await menu.getByTestId('remove-set').tap();
  await expect(menu).toHaveCount(0);
  await expect(view.getByTestId('set-todo')).toHaveCount(todo - 1);
  const toast = page.getByRole('status').filter({ hasText: 'Set removed' });
  await expect(toast).toBeVisible();
  await page.waitForTimeout(500); // the toast and the page have settled
  const t = (await toast.boundingBox())!;
  const apart = (a: { y: number; height: number }, name: string) =>
    expect(t.y + t.height <= a.y + 0.5 || a.y + a.height <= t.y + 0.5, `the toast clears ${name}`).toBe(true);
  apart((await view.getByTestId('log-set').boundingBox())!, 'Log set');
  apart((await page.getByTestId('rest-timer').boundingBox())!, 'the rest bar');
  apart((await view.locator('[data-state="current"]').boundingBox())!, 'the current set line');
  // What a finger gets at Undo's and Log set's middles: the controls themselves.
  const hit = (l: ReturnType<Page['getByRole']>) =>
    l.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!at && el.contains(at);
    });
  expect(await hit(view.getByTestId('log-set')), 'Log set takes a tap').toBe(true);
  const undo = toast.getByRole('button', { name: 'Undo' });
  expect(await hit(undo), 'Undo takes a tap').toBe(true);
  await shot(page, 'workout-exercise', 'toast', 'Set removed with Undo, above Log set and the rest bar', false, DIR);
  await page.waitForTimeout(700); // past the toast's own arm time (TOAST_ARM_MS)
  await undo.tap();
  await expect(view.getByTestId('set-todo')).toHaveCount(todo);
  expect(errors).toEqual([]);
});
