import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, exerciseView, navIdle, seedFinished, usePlan } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';
import { simulateSafeAreas } from './helpers/layout';
import { shotIn } from './helpers/auditShot';
import { openInfo } from './helpers/demo';

// PLAN M19d (docs/ux-polish-m19.md, M19d Layout): one test per bullet, at the 320 floor, iPhone SE,
// 393 x 852 and 440 x 956, at the normal and the largest text, each rule read by measurement.
// M19D_SHOT=before|after writes the judged shots to reports/monolith/m19d/<bullet>-<when>[-large]-<phone>.jpg.

const DIR = 'reports/monolith/m19d';
const SQUAT = 'barbell-back-squat';
const SIZES: Record<string, { width: number; height: number }> = { 'iPhone 15': { width: 393, height: 852 }, 'iPhone 17 Pro Max': { width: 440, height: 956 } };

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await simulateSafeAreas(page);
  const size = SIZES[test.info().project.name];
  if (size) await page.setViewportSize(size);
});

const shot = async (page: Page, bullet: string, big: boolean) => {
  const when = process.env.M19D_SHOT;
  if (when) await shotIn(page, DIR, `${bullet}-${when}${big ? '-large' : ''}`);
};

/** Words cut by their own box (scrollWidth past clientWidth) or past either screen edge, inside `scope`. */
const cutWords = (scope: Locator) =>
  scope.evaluate((root) => {
    const out: string[] = [];
    for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))] as HTMLElement[]) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (!r.width || !r.height || s.visibility === 'hidden') continue;
      const name = `"${el.textContent!.trim().slice(0, 30)}"`;
      if (s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${name} cut ${el.scrollWidth}>${el.clientWidth}`);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} off screen ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    return out;
  });
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const tall = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  expect(Math.min(b.width, b.height), 'a 44 pt tap').toBeGreaterThanOrEqual(43.5);
};
/** The buttons, radios and switches in view whose words are a unit (a control that changes a unit). */
const unitControls = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('button, [role="radio"], [role="tab"], [role="switch"], input, select'))
      .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden')
      .map((el) => (el.textContent ?? el.getAttribute('aria-label') ?? '').trim())
      .filter((t) => /^(lb|kg|mi|km|miles|kilometers|kilometres|pounds|kilograms|cm|in)$/i.test(t)),
  );

/** Words of the heading that are split across lines (each word's letters must share one line box). */
const splitWords = (title: Locator) =>
  title.evaluate((el) => {
    const text = el.firstChild as Text;
    const out: string[] = [];
    const re = /\S+/g;
    for (let m = re.exec(text.data); m; m = re.exec(text.data)) {
      const r = document.createRange();
      r.setStart(text, m.index);
      r.setEnd(text, m.index + m[0].length);
      const tops = new Set(Array.from(r.getClientRects()).map((b) => Math.round(b.top)));
      if (tops.size > 1) out.push(m[0]);
    }
    return out;
  });
/** The empty state's action, scrolled to: whole, and above the tab bar. */
async function actionReachable(page: Page, empty: Locator) {
  const action = empty.getByRole('button');
  // As far down as the page goes (a person scrolls to the end): its bottom padding clears the tab bar.
  await action.evaluate((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY !== 'visible') p.scrollTop = p.scrollHeight;
  });
  await page.waitForTimeout(200);
  await expect(action).toBeInViewport({ ratio: 1 });
  const [a, tab] = [(await action.boundingBox())!, (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!];
  expect(a.y + a.height, 'the action clears the tab bar').toBeLessThanOrEqual(tab.y + 0.5);
}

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

for (const big of [false, true]) {
  const T = big ? ' (largest text)' : '';

  test(`M19d Today: the rotation is labelled, Start is a full tap in the thumb half, nothing cut${T} @matrix`, async ({ page }) => {
    await usePlan(page);
    await page.waitForTimeout(4500); // the "Plan saved" toast goes
    await page.evaluate(() => document.querySelectorAll<HTMLElement>('*').forEach((e) => e.scrollTop > 0 && e.scrollTo({ top: 0 })));
    if (big) await largestTextExact(page);
    await expect(page.getByTestId('week-words')).toHaveText(/ · Day \d+ of \d+/);
    const dots = page.locator('[data-testid^="week-day-"]');
    for (const dot of await dots.all()) await expect(dot).toHaveText(/\d/);
    const start = page.getByRole('button', { name: 'Start', exact: true });
    await tall(start);
    if (!big) {
      // Normal text: Start is in the first screen, its middle in the lower part a thumb reaches.
      await expect(start).toBeInViewport({ ratio: 1 });
      const b = (await start.boundingBox())!;
      expect((b.y + b.height / 2) / page.viewportSize()!.height).toBeGreaterThanOrEqual(0.4);
    }
    expect(await cutWords(page.locator('main'))).toEqual([]);
    await noSideScroll(page);
  });

  test(`M19d Run: GPS off shows a small location card with a real Turn on GPS button, no world map, no gym label${T} @matrix`, async ({ page }) => {
    await page.goto('./#/run');
    await expect(page.getByTestId('gps-chip')).toHaveAttribute('data-status', 'ask');
    await page.waitForTimeout(800);
    if (big) await largestTextExact(page);
    await shot(page, 'run-gps-off', big);
    const card = page.getByTestId('run-location-off');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('run-map')).toHaveAttribute('data-asleep', 'true');
    await expect(page.getByTestId('gym-pill')).toHaveCount(0);
    const turnOn = card.getByRole('button', { name: 'Turn on GPS' });
    await expect(turnOn).toBeInViewport({ ratio: 1 });
    await tall(turnOn);
    // Compact: the card is a small part of the screen, and Start stays in view under it.
    expect((await card.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height * 0.4);
    const start = page.getByTestId('run-start');
    // Normal text: Start in the first screen too (the largest text may scroll the controls, as before).
    if (!big) await expect(start).toBeInViewport({ ratio: 1 });
    const [c, s] = [(await card.boundingBox())!, (await start.boundingBox())!];
    expect(c.y + c.height).toBeLessThanOrEqual(s.y);
    // It overlaps nothing: under the GPS chip and the settings, above the run types; no map credit (no map).
    const [chip, gear, types] = [(await page.getByTestId('gps-chip').boundingBox())!, (await page.getByTestId('run-settings').boundingBox())!, (await page.getByTestId('run-types').boundingBox())!];
    const head = Math.max(chip.y + chip.height, gear.y + gear.height);
    expect(c.y).toBeGreaterThanOrEqual(head - 0.5);
    // No map drawn, no room kept for it: the card follows the header within the normal section gap (24 pt + 8).
    expect(c.y - head, 'empty block between the header and the card').toBeLessThanOrEqual(32);
    expect(c.y + c.height).toBeLessThanOrEqual(types.y + 0.5);
    await expect(page.getByTestId('map-credit')).toHaveCount(0);
    // Turn on GPS once: the card's button; the chip is a plain status.
    await expect(page.getByRole('button', { name: /Turn on GPS/ })).toHaveCount(1);
    await expect(page.getByTestId('gps-chip')).toHaveText('GPS off');
    // Plain: not a control and not in the action colour.
    await expect(page.getByTestId('gps-chip')).toHaveAttribute('role', 'status');
    const [chipColour, ice] = await page.getByTestId('gps-chip').evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--accent)';
      el.append(probe);
      const out = [getComputedStyle(el.firstElementChild!).color, getComputedStyle(probe).color];
      probe.remove();
      return out;
    });
    expect(chipColour).not.toBe(ice);
    expect(await cutWords(card)).toEqual([]);
    await noSideScroll(page);
  });

  test(`M19d Run: GPS off with the unfinished run check failed: the card, then Try again in place of Start, nothing overlaps${T} @matrix`, async ({ page }) => {
    // RUNread: the recovery read (the scan for an open run in the runs table) fails, so Start gives way to the read error.
    await page.addInitScript(() => {
      const original = IDBObjectStore.prototype.openCursor;
      IDBObjectStore.prototype.openCursor = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['openCursor']>) {
        if (this.name === 'runs') throw new DOMException('injected recovery read failure', 'UnknownError');
        return original.apply(this, args);
      };
      // fix-bugs-1211b: the open run is looked for by its start first (the startedAt index), so that read fails too.
      const byIndex = IDBIndex.prototype.openCursor;
      IDBIndex.prototype.openCursor = function (this: IDBIndex, ...args: Parameters<IDBIndex['openCursor']>) {
        if (this.objectStore.name === 'runs') throw new DOMException('injected recovery read failure', 'UnknownError');
        return byIndex.apply(this, args);
      };
      const allByIndex = IDBIndex.prototype.getAll;
      IDBIndex.prototype.getAll = function (this: IDBIndex, ...args: Parameters<IDBIndex['getAll']>) {
        if (this.objectStore.name === 'runs') throw new DOMException('injected recovery read failure', 'UnknownError');
        return allByIndex.apply(this, args);
      };
    });
    await page.goto('./#/run');
    const error = page.getByTestId('load-error');
    await expect(error).toContainText('Could not check for a run you did not finish');
    await page.waitForTimeout(500);
    if (big) await largestTextExact(page);
    await shot(page, 'run-gps-off-read-error', big);
    const card = page.getByTestId('run-location-off');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('run-start')).toHaveCount(0);
    const retry = error.getByRole('button', { name: 'Try again', exact: true });
    // As far down as the screen goes (the largest text scrolls the controls): clear of the tab bar.
    await retry.evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY !== 'visible') p.scrollTop = p.scrollHeight;
    });
    await page.waitForTimeout(200);
    await expect(retry).toBeInViewport({ ratio: 1 });
    await tall(retry);
    const [c, e, tab] = [(await card.boundingBox())!, (await error.boundingBox())!, (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!];
    expect(c.y + c.height, 'the card sits above the read error').toBeLessThanOrEqual(e.y + 0.5);
    expect((await retry.boundingBox())!.y + (await retry.boundingBox())!.height).toBeLessThanOrEqual(tab.y + 0.5);
    expect(await cutWords(error)).toEqual([]);
    await noSideScroll(page);
  });

  test(`M19d Plans: "You're on: <plan>" at the top, short plan descriptions${T} @matrix`, async ({ page }) => {
    await usePlan(page);
    await page.goto('./#/plans');
    const line = page.getByTestId('plan-line');
    await expect(line).toContainText('Classic 5 Day Split');
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'plans', big);
    await expect(line).toHaveText(/^You're on: Classic 5 Day Split/);
    await expect(line).toBeInViewport({ ratio: 1 });
    expect(await cutWords(line)).toEqual([]);
    await page.getByTestId('plan-five-day-split').first().tap();
    await expect(page.getByRole('heading', { name: 'Classic 5 Day Split', level: 1 })).toBeVisible();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'plan-summary', big);
    const summary = page.getByTestId('plan-summary');
    await expect(summary).toBeVisible();
    expect((await summary.innerText()).length).toBeLessThanOrEqual(70);
    expect(await cutWords(summary)).toEqual([]);
    await noSideScroll(page);
  });

  test(`M19d exercise info: a small muscle map and no "Which body?" question${T} @matrix`, async ({ page }) => {
    // A phone that never picked a body (the fixture marks the old question as asked: undo that).
    await page.addInitScript(() => localStorage.removeItem('anygym.muscleBodyAsked'));
    await openSquat(page);
    const info = await openInfo(page, 'Barbell Back Squat');
    const pair = info.getByTestId('muscle-pair');
    await pair.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'exercise-muscles', big);
    await expect(page.getByTestId('body-ask')).toHaveCount(0);
    await expect(page.getByText(/Which body/)).toHaveCount(0);
    // The drawing (both bodies) takes at most a quarter of the screen's height.
    const stage = pair.getByRole('img');
    expect((await stage.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height * 0.25);
    expect(await cutWords(pair)).toEqual([]);
    await noSideScroll(page);
  });

  test(`M19d picker: All is strictly A to Z, every body part chip can be seen whole${T} @matrix`, async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'picker', big);
    const all = sheet.getByRole('region', { name: 'All' }).or(sheet.locator('section').filter({ has: page.getByText('All', { exact: true }) })).first();
    const names = await all.getByRole('button').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()).filter(Boolean));
    expect(names.length).toBeGreaterThan(20);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const chips = sheet.getByRole('group', { name: 'Body part' }).or(sheet.locator('[class*="chips"]')).first();
    for (const chip of await chips.getByRole('button').all()) {
      await chip.scrollIntoViewIfNeeded();
      await tall(chip);
      const [c, s] = [(await chip.boundingBox())!, (await sheet.boundingBox())!];
      expect(c.x).toBeGreaterThanOrEqual(s.x - 0.5);
      expect(c.x + c.width).toBeLessThanOrEqual(s.x + s.width + 0.5);
      expect(await cutWords(chip)).toEqual([]);
    }
    await noSideScroll(page);
  });

  test(`M19d empty states: one big dim mark, one line, one ice blue action${T} @matrix`, async ({ page }) => {
    await page.goto('./#/history');
    await expect(page.getByRole('heading', { name: 'No workouts yet' })).toBeVisible();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await page.waitForTimeout(300);
    await shot(page, 'empty-history', big);
    const empty = page.getByTestId('empty-state');
    const read = (l: Locator) =>
      l.evaluate((el) => {
        const title = el.querySelector('h2')!;
        const line = el.querySelectorAll('p');
        const buttons = el.querySelectorAll('button');
        const probe = document.createElement('span');
        probe.style.color = 'var(--text-2)';
        el.append(probe);
        const dim = getComputedStyle(probe).color;
        probe.remove();
        const ice = (() => {
          probe.style.color = 'var(--accent)';
          el.append(probe);
          const c = getComputedStyle(probe).color;
          probe.remove();
          return c;
        })();
        const b = buttons[0];
        return { title: getComputedStyle(title).color, dim, lines: line.length, buttons: buttons.length, line: b ? getComputedStyle(b, '::after').backgroundColor : null, ice, size: parseFloat(getComputedStyle(title).fontSize) };
      });
    const h = await read(empty);
    expect(h).toMatchObject({ lines: 1, buttons: 1 });
    expect(h.title).toBe(h.dim);
    expect(h.size).toBeGreaterThanOrEqual(24);
    expect(h.line).toBe(h.ice);
    await page.waitForTimeout(300); // the words refit to the new text size
    expect(await splitWords(empty.locator('h2')), 'no word broken across lines').toEqual([]);
    expect(await cutWords(empty)).toEqual([]);
    await actionReachable(page, empty);
    // Run records with no route yet: the heatmap's empty state has its one action too.
    await page.goto('./#/history/runs');
    await page.getByRole('radio', { name: 'Heatmap' }).or(page.getByRole('button', { name: 'Heatmap' })).first().tap();
    await expect(page.getByRole('heading', { name: 'No routes yet' })).toBeVisible();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await page.waitForTimeout(300);
    await shot(page, 'empty-routes', big);
    const runs = page.getByTestId('empty-state');
    expect(await read(runs)).toMatchObject({ lines: 1, buttons: 1 });
    await tall(runs.getByRole('button'));
    await page.waitForTimeout(300);
    expect(await splitWords(runs.locator('h2')), 'no word broken across lines').toEqual([]);
    expect(await cutWords(runs)).toEqual([]);
    await actionReachable(page, runs);
    await noSideScroll(page);
  });

  test(`M19d You: the Auto level up line is short and whole${T} @matrix`, async ({ page }) => {
    await page.goto('./#/settings');
    const coach = page.getByTestId('settings-coach');
    await coach.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'auto-level-up', big);
    const text = (await coach.getByText(/your reps/).innerText()).trim();
    expect(text.length).toBeGreaterThan(10);
    expect(text.length).toBeLessThanOrEqual(100);
    expect(await cutWords(coach)).toEqual([]);
  });

  test(`M19d units: no unit control outside You${T} @matrix`, async ({ page }) => {
    await usePlan(page);
    if (big) await largestTextExact(page);
    expect(await unitControls(page)).toEqual([]);
    for (const tab of ['#/plans', '#/history']) {
      await page.goto(`./${tab}`);
      await page.waitForTimeout(500);
      expect(await unitControls(page)).toEqual([]);
    }
    // Run: the distance goal and its custom wheel name the unit; the unit is changed on You only.
    await page.goto('./#/run');
    await page.getByTestId('run-type-distance').tap();
    await page.getByTestId('distance-custom').tap();
    const sheet = page.getByTestId('goal-sheet-distance');
    await expect(sheet.getByTestId('distance-wheel-column')).toBeVisible();
    await page.waitForTimeout(400);
    if (big) await largestTextExact(page);
    await shot(page, 'units-run-goal', big);
    await expect(page.getByTestId('run-unit')).toHaveCount(0);
    expect(await unitControls(page)).toEqual([]);
    // The 5 km preset on a miles phone starts the wheel at the same length in miles, never "5 mi".
    await expect(sheet.getByTestId('goal-unit')).toHaveText('In miles. Change it on You.');
    await expect(page.getByTestId('goal-done')).toHaveText('Set 3 mi');
    expect(await cutWords(sheet)).toEqual([]);
    // You keeps the units.
    await page.goto('./#/settings');
    await expect(page.getByTestId('units-distance').or(page.getByRole('radio', { name: /^(mi|km|Miles|Kilometers)$/ })).first()).toBeVisible();
  });

  test(`M19d units: a goal set in miles still opens in miles after You switches to kilometers${T} @matrix`, async ({ page }) => {
    // A miles phone: a custom 3.5 mi goal.
    await page.goto('./#/run');
    await page.getByTestId('run-type-distance').tap();
    await page.getByTestId('distance-custom').tap();
    await page.getByTestId('distance-wheel-column').focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByTestId('goal-done')).toHaveText('Set 3.5 mi');
    await page.getByTestId('goal-done').tap();
    await expect(page.getByTestId('run-goal')).toContainText('3.5 mi');
    // Kilometers on You.
    await page.goto('./#/settings');
    await page.getByTestId('settings-distance').getByRole('radio', { name: 'km' }).tap();
    await expect(page.getByTestId('settings-distance').getByRole('radio', { name: 'km' })).toHaveAttribute('aria-checked', 'true');
    // Back on Run the goal and its wheel say 3.5 mi, never 3.5 km.
    await page.goto('./#/run');
    await expect(page.getByTestId('run-goal')).toContainText('3.5 mi');
    await page.getByTestId('run-goal').tap();
    const sheet = page.getByTestId('goal-sheet-distance');
    await expect(sheet.getByTestId('distance-wheel-column')).toBeVisible();
    if (big) await largestTextExact(page);
    await expect(sheet.getByTestId('goal-unit')).toHaveText('In miles, as this goal was set. Units are on You.');
    await expect(page.getByTestId('goal-done')).toHaveText('Set 3.5 mi');
    expect(await cutWords(sheet)).toEqual([]);
    // Set keeps it exactly (nothing converted, no drift).
    await page.getByTestId('goal-done').tap();
    await expect(page.getByTestId('run-goal')).toContainText('3.5 mi');
  });

  test(`M19d graphite: html and body are the graphite token${T} @matrix`, async ({ page }) => {
    await page.goto('./');
    if (big) await largestTextExact(page);
    const bg = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.background = 'var(--bg)';
      document.body.append(probe);
      const token = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { token, html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor };
    });
    expect(bg.token).toBe('rgb(17, 18, 20)');
    expect(bg.html).toBe(bg.token);
    expect(bg.body).toBe(bg.token);
  });

  test(`M19d keyboard: the exercise screen opens no phone keyboard, so Log set is never covered${T} @matrix`, async ({ page }) => {
    const view = await openSquat(page);
    if (big) await largestTextExact(page);
    const typed = 'input:not([type=button]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=""], [contenteditable="true"]';
    await expect(view.locator(typed)).toHaveCount(0);
    // The weight and the reps are taps that open the app's own pickers, never a text field.
    await view.getByTestId('weight-cell').first().tap();
    const weight = page.getByRole('dialog', { name: 'Pick the weight' });
    await expect(weight).toBeVisible();
    await expect(page.locator(typed)).toHaveCount(0);
    await weight.getByRole('button', { name: 'Done' }).tap();
    await expect(weight).toHaveCount(0);
    // The phone's visible area shrinking (as a keyboard would) leaves Log set in view and tappable.
    const log = view.getByTestId('log-set');
    await expect(log).toBeInViewport({ ratio: 1 });
    await tall(log);
  });

  test(`M19d first time hint and current set line: inside the screen, above the pinned Log set${T} @matrix`, async ({ page }) => {
    const view = await openSquat(page);
    if (big) await largestTextExact(page);
    await page.waitForTimeout(300);
    const hint = page.locator('[data-hint="setCard"]');
    if (await hint.count()) {
      const lines = await hint.evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        return Array.from(r.getClientRects()).map((b) => [b.left, b.right]);
      });
      for (const [l, r] of lines) {
        expect(l).toBeGreaterThanOrEqual(-0.5);
        expect(r).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
      }
      const [h, log] = [(await hint.boundingBox())!, (await view.getByTestId('log-set').boundingBox())!];
      expect(h.y + h.height).toBeLessThanOrEqual(log.y + 0.5);
    }
    const current = view.locator('[data-state="current"]');
    for (const part of [current, checkCurrent(view), view.getByTestId('log-set')]) await expect(part).toBeInViewport({ ratio: 1 });
    const [c, log] = [(await current.boundingBox())!, (await view.getByTestId('log-set').boundingBox())!];
    expect(c.y + c.height).toBeLessThanOrEqual(log.y + 0.5);
    await noSideScroll(page);
  });
}
