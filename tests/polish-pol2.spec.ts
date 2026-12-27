// PLAN POL2 (the owner's request of Dec 18, pass 2): control micro-interactions. Toggle squash, button
// to progress, origin-aware sheets and menus, search expand. Transform and opacity only, Reduce Motion
// respected, and nothing about what is saved or when changes.
import { expect, test, type Locator, type Page } from './fixtures';
import { placeAtRest } from './helpers/controls';
import { addIdbSeams, holdNextSetWrite, releaseSetWrite } from './helpers/idb';
import { bar185, checkCurrent, dbAll, exerciseView, navIdle, quickWith, seedFinished } from './workout-helpers';

test.beforeEach(async ({ page }) => {
  test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'POL2 runs on iPhone 15 and iPhone SE');
  await recordMotion(page);
});

/**
 * Records every animation the page starts (WAAPI keyframes and CSS transitions) with the element it
 * runs on, so a test can say what moved and which properties it touched, however short the motion.
 */
const recordMotion = (page: Page) =>
  page.addInitScript(() => {
    type M = { el: Element; props: string[] };
    const w = window as unknown as { __motion: M[] };
    w.__motion = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, frames: Keyframe[] | PropertyIndexedKeyframes | null, opts?: number | KeyframeAnimationOptions) {
      const list = Array.isArray(frames) ? frames : frames ? [frames as Keyframe] : [];
      const props = [...new Set(list.flatMap((f) => Object.keys(f).filter((p) => !['offset', 'easing', 'composite'].includes(p))))];
      w.__motion.push({ el: this, props });
      return animate.call(this, frames, opts);
    } as typeof Element.prototype.animate;
    document.addEventListener('transitionrun', (e) => w.__motion.push({ el: e.target as Element, props: [(e as TransitionEvent).propertyName] }), true);
  });
/** The properties every recorded animation on this element (or inside it, with `deep`) touched. */
const animatedProps = (l: Locator, deep = false) =>
  l.evaluate((el, deep) => (window as unknown as { __motion: Array<{ el: Element; props: string[] }> }).__motion.filter((m) => m.el === el || (deep && el.contains(m.el))).flatMap((m) => m.props), deep);
const runningCount = (l: Locator) => l.evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length);
/** The computed scale of an element's transform (x, y). */
const scaleOf = (l: Locator) =>
  l.evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform === 'none' ? undefined : getComputedStyle(el).transform);
    return [Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)];
  });

async function you(page: Page) {
  await page.goto('./#/settings');
  const units = page.getByTestId('settings-units');
  await expect(units).toBeVisible();
  await expect(units).not.toHaveAttribute('aria-disabled', /.*/);
  await units.scrollIntoViewIfNeeded();
  return units;
}

test.describe('toggle squash', () => {
  test('the units line slides with transform only, stretched on the way, and ends at scale 1; the unit is saved at the tap', async ({ page }) => {
    const units = await you(page);
    const pill = units.locator('[data-pill]');
    const from = await pill.boundingBox();
    await units.getByRole('radio', { name: 'kg', exact: true }).tap();
    // The value is saved and shown at once: the gym says kg while the line is still on its way.
    await expect(units.getByRole('radio', { name: 'kg', exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => (await dbAll<{ unit: string }>(page, 'gyms')).some((g) => g.unit === 'kg')).toBe(true);
    await expect.poll(() => animatedProps(pill)).toContain('transform');
    expect(new Set(await animatedProps(pill))).toEqual(new Set(['transform']));
    await expect.poll(() => runningCount(pill)).toBe(0);
    expect(await scaleOf(pill)).toEqual([1, 1]);
    expect((await pill.boundingBox())!.x).toBeGreaterThan(from!.x + 10);
    expect(await pill.evaluate((el) => (el as HTMLElement).style.willChange)).toBe('');
  });

  test('the Colored plates knob stretches on its slide (transform only) and settles at scale 1', async ({ page }) => {
    await you(page);
    const sw = page.getByRole('switch', { name: 'Colored plates' });
    const knob = page.locator('label', { has: sw }).locator('[data-knob]');
    const was = await sw.isChecked();
    await page.locator('label', { has: sw }).tap();
    await expect(sw).toBeChecked({ checked: !was });
    await expect.poll(() => animatedProps(knob)).toContain('transform');
    expect(new Set(await animatedProps(knob))).toEqual(new Set(['transform']));
    await expect.poll(async () => (await dbAll<{ plateColors?: string }>(page, 'gyms')).some((g) => (g.plateColors === 'color') === !was)).toBe(true);
    await expect.poll(() => runningCount(knob)).toBe(0);
    expect(await scaleOf(knob)).toEqual([1, 1]);
  });

  test('Reduce Motion: the line is simply there, nothing in flight', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const units = await you(page);
    const pill = units.locator('[data-pill]');
    await units.getByRole('radio', { name: 'kg', exact: true }).tap();
    await expect(units.getByRole('radio', { name: 'kg', exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => (await dbAll<{ unit: string }>(page, 'gyms')).some((g) => g.unit === 'kg')).toBe(true);
    expect(await animatedProps(pill)).toEqual([]);
    expect(await runningCount(pill)).toBe(0);
    expect(await scaleOf(pill)).toEqual([1, 1]);
  });
});

/**
 * Watches the Finish button: when it went aria-busy, when its bar first showed, when it stopped
 * being busy (ms on the page clock), and whether the bar ever showed.
 */
const watchBusy = (page: Page) =>
  page.evaluate(() => {
    type B = { busyAt: number | null; barAt: number | null; idleAt: number | null };
    const w = window as unknown as { __busy: B };
    w.__busy = { busyAt: null, barAt: null, idleAt: null };
    const look = () => {
      const b = [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === 'Finish');
      if (!b) return;
      const now = performance.now();
      if (b.getAttribute('aria-busy') === 'true' && w.__busy.busyAt === null) w.__busy.busyAt = now;
      if (b.querySelector('[data-busy-bar]') && w.__busy.barAt === null) w.__busy.barAt = now;
      if (w.__busy.busyAt !== null && b.getAttribute('aria-busy') !== 'true' && w.__busy.idleAt === null) w.__busy.idleAt = now;
    };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy'] });
  });
const busyLog = (page: Page) => page.evaluate(() => (window as unknown as { __busy: { busyAt: number | null; barAt: number | null; idleAt: number | null } }).__busy);

/** Squat with a finished workout behind it (every row starts at 185 lb x 10), on its exercise view. */
async function squat(page: Page) {
  await addIdbSeams(page);
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 10, load: bar185 }, { reps: 10, load: bar185 }] });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await navIdle(page);
  return view;
}

/** The next write of a finished session is refused by IndexedDB, once (an injected failure). */
const failFinishWrite = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __failFinish?: boolean };
    w.__failFinish = true;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      const v = args[0] as { endedAt?: number } | undefined;
      if (this.name === 'sessions' && w.__failFinish && v && v.endedAt !== undefined) {
        w.__failFinish = false;
        throw new DOMException('injected write failure', 'UnknownError');
      }
      return put.apply(this, args);
    };
  });

test.describe('button to progress', () => {
  const finishButton = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });

  test('a slow Finish: after a beat the bar shows in a box of unchanged size, then the finish screen', async ({ page }) => {
    const view = await squat(page);
    const finish = finishButton(page);
    // Its layout box (a screen entrance may still be scaling the header a hair).
    const layout = () => finish.evaluate((el) => [(el as HTMLElement).offsetLeft, (el as HTMLElement).offsetTop, (el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
    const box = await layout();
    await holdNextSetWrite(page);
    await checkCurrent(view).tap();
    await watchBusy(page);
    await finish.tap();
    // Finish waits for the set still saving (PLAN SV1): the button says so and shows the bar.
    await expect(finish).toHaveAttribute('aria-busy', 'true');
    await expect(finish.locator('[data-busy-bar]')).toBeVisible();
    expect(await layout()).toEqual(box);
    const log = await busyLog(page);
    expect(log.barAt! - log.busyAt!).toBeGreaterThanOrEqual(140);
    // Only opacity and transform moved inside the button.
    expect((await animatedProps(finish, true)).every((p) => p === 'opacity' || p === 'transform')).toBe(true);
    await releaseSetWrite(page);
    await expect(page).toHaveURL(/\/done$/);
  });

  test('a fast Finish shows no bar (work inside the beat never flickers)', async ({ page }) => {
    const view = await squat(page);
    await checkCurrent(view).tap();
    await expect(view.getByTestId('set-row')).toHaveCount(1);
    await watchBusy(page);
    await finishButton(page).tap();
    await expect(page).toHaveURL(/\/done$/);
    const log = await busyLog(page);
    // The bar is never shown before the beat; a Finish done inside it never showed one at all.
    if (log.busyAt !== null && log.idleAt !== null && log.idleAt - log.busyAt < 140) expect(log.barAt).toBeNull();
    if (log.barAt !== null) expect(log.barAt - log.busyAt!).toBeGreaterThanOrEqual(140);
  });

  test('a failed Finish comes back to its words with the existing error', async ({ page }) => {
    const view = await squat(page);
    const finish = finishButton(page);
    await holdNextSetWrite(page);
    await checkCurrent(view).tap();
    await finish.tap();
    await expect(finish.locator('[data-busy-bar]')).toBeVisible();
    await failFinishWrite(page);
    await releaseSetWrite(page);
    await expect(page.getByText('Could not finish. Try again.')).toBeVisible();
    await expect(finish).not.toHaveAttribute('aria-busy', /.*/);
    await expect(finish.locator('[data-busy-bar]')).toHaveCount(0);
    await expect(finish).toHaveText('Finish');
    await expect.poll(() => finish.locator('span').first().evaluate((el) => getComputedStyle(el.querySelector('span') ?? el).opacity)).toBe('1');
    await expect(page).not.toHaveURL(/\/done$/);
  });

  test('Reduce Motion: the bar is there but nothing sweeps', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const view = await squat(page);
    const finish = finishButton(page);
    await holdNextSetWrite(page);
    await checkCurrent(view).tap();
    await finish.tap();
    const bar = finish.locator('[data-busy-bar]');
    await expect(bar).toBeVisible();
    expect(await bar.evaluate((el) => el.querySelector('span')!.getAnimations().length)).toBe(0);
    await releaseSetWrite(page);
    await expect(page).toHaveURL(/\/done$/);
  });
});

/** Where an element grows from, in page coordinates (its box's top left plus its transform-origin). */
const originOnPage = (l: Locator, box: 'self' | 'parent' = 'self') =>
  l.evaluate((el, box) => {
    const [ox, oy] = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat) as [number, number];
    const r = (box === 'parent' ? el.parentElement! : el).getBoundingClientRect();
    return { x: r.left + ox, y: r.top + oy };
  }, box);
const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, top: b.y };
};

test.describe('origin-aware menus and sheets', () => {
  async function badgeOnDevPage(page: Page) {
    await page.goto('./?dev#/dev/ui');
    await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
    await page.getByRole('button', { name: 'Log a best set' }).tap();
    const badge = page.getByTestId('pr-badge').first();
    await badge.scrollIntoViewIfNeeded();
    await expect(badge).toBeVisible();
    return badge;
  }

  test('the New best popover grows out of its badge (scale and opacity) and goes back into it', async ({ page }) => {
    const badge = await badgeOnDevPage(page);
    await badge.tap();
    const pop = page.getByTestId('pr-popover');
    await expect(pop).toBeVisible();
    await expect.poll(() => runningCount(pop)).toBe(0);
    const o = await originOnPage(pop, 'parent');
    const b = await centre(badge);
    const p = (await pop.boundingBox())!;
    // Its own bottom edge, right over the badge, within a few points of the badge's centre line.
    expect(Math.abs(o.x - b.x)).toBeLessThanOrEqual(4);
    expect(Math.abs(o.y - (p.y + p.height))).toBeLessThanOrEqual(2);
    expect(b.top - o.y).toBeLessThanOrEqual(14);
    expect(await scaleOf(pop)).toEqual([1, 1]);
    expect((await animatedProps(pop)).every((x) => ['opacity', 'transform', 'scale'].includes(x))).toBe(true);
    await page.getByRole('heading', { name: 'Components' }).tap();
    await expect(pop).toHaveCount(0);
  });

  test('a sheet opened from a button grows a little toward it (its transform-origin is on the button)', async ({ page }) => {
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    await navIdle(page);
    const more = page.getByRole('button', { name: 'More for Barbell Back Squat' });
    // Where the button is when tapped (the app behind steps back once a sheet is open).
    await placeAtRest(more);
    const m = await centre(more);
    await more.tap();
    const menu = page.getByRole('dialog', { name: 'Barbell Back Squat options' });
    await expect(menu).toHaveAttribute('data-state', 'open');
    const o = await originOnPage(menu);
    const d = (await menu.boundingBox())!;
    expect(Math.abs(o.x - m.x)).toBeLessThanOrEqual(4);
    expect(Math.abs(o.y - (d.y + d.height))).toBeLessThanOrEqual(2);
    await expect.poll(() => scaleOf(menu)).toEqual([1, 1]);
    expect((await animatedProps(menu)).every((x) => ['opacity', 'transform', 'scale', 'translate'].includes(x))).toBe(true);
    // A pull still closes it (PR 31's rule), back toward the same place.
    await page.getByTestId('sheet-scrim').tap({ position: { x: 20, y: 60 } });
    await expect(menu).toHaveCount(0);
  });

  test('Reduce Motion: the popover and the sheet only fade, no transform in flight', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const badge = await badgeOnDevPage(page);
    await badge.tap();
    const pop = page.getByTestId('pr-popover');
    await expect(pop).toBeVisible();
    expect(await scaleOf(pop)).toEqual([1, 1]);
    expect((await animatedProps(pop)).filter((x) => x !== 'opacity')).toEqual([]);
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    await navIdle(page);
    await page.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
    const menu = page.getByRole('dialog', { name: 'Barbell Back Squat options' });
    await expect(menu).toBeVisible();
    expect(await scaleOf(menu)).toEqual([1, 1]);
    expect((await animatedProps(menu)).filter((x) => x !== 'opacity')).toEqual([]);
  });
});

test.describe('search expand', () => {
  async function picker(page: Page) {
    await page.goto('./');
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await expect(page.getByTestId('workout-title')).toBeVisible();
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    if (!(await sheet.isVisible())) await page.getByRole('button', { name: '+ Add exercise' }).tap();
    await expect(sheet).toHaveAttribute('data-state', 'open');
    const search = sheet.getByRole('searchbox', { name: 'Search exercises' });
    const row = sheet.locator('[data-search-row]');
    const chips = sheet.getByRole('group', { name: 'Body part' });
    // Every frame from now: where the chips under the field are, and when focus and the click came.
    await page.evaluate(() => {
      const w = window as unknown as { __tops: number[]; __focusAt: number; __clickAt: number };
      w.__tops = [];
      w.__focusAt = 0;
      w.__clickAt = 0;
      const chipsEl = document.querySelector('[role="group"][aria-label="Body part"]')!;
      const input = document.querySelector('input[type="search"]')!;
      input.addEventListener('focus', () => void (w.__focusAt = w.__focusAt || performance.now()));
      document.addEventListener('click', () => void (w.__clickAt = w.__clickAt || performance.now()), true);
      const loop = () => {
        w.__tops.push(chipsEl.getBoundingClientRect().top);
        if (w.__tops.length < 600) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    return { sheet, search, row, chips };
  }
  const frameState = (row: Locator) =>
    row.locator('[data-search-frame]').evaluate((el) => ({ opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }));

  test('closed it is the icon; a tap focuses the field in that same tap and it unrolls with transform and opacity; the list below never moves', async ({ page }) => {
    const { sheet, search, row, chips } = await picker(page);
    await expect(row).not.toHaveAttribute('data-open', /.*/);
    const closed = await frameState(row);
    expect(closed.opacity).toBe('0');
    expect(closed.transform).toMatch(/^matrix\(0\.\d+, 0, 0, 1, 0, 0\)$/);
    const top = (await chips.boundingBox())!.y;
    await search.tap();
    await expect(search).toBeFocused();
    const t = await page.evaluate(() => {
      const w = window as unknown as { __focusAt: number; __clickAt: number };
      return { focusAt: w.__focusAt, clickAt: w.__clickAt };
    });
    // Focus came with the tap itself (before its click), never from a timer after it.
    expect(t.focusAt).toBeGreaterThan(0);
    expect(t.focusAt).toBeLessThanOrEqual(t.clickAt);
    await expect(row).toHaveAttribute('data-open', /.*/);
    await expect.poll(async () => (await frameState(row)).transform).toBe('none');
    expect((await frameState(row)).opacity).toBe('1');
    const props = await animatedProps(row, true);
    expect(props).toContain('transform');
    expect(props.every((p) => p === 'transform' || p === 'opacity')).toBe(true);
    await search.fill('squat');
    await expect(sheet.getByRole('button', { name: 'Barbell Back Squat', exact: true })).toBeVisible();
    // Emptied and left: it rolls back up to the icon.
    await search.fill('');
    await sheet.getByRole('heading', { name: 'Add exercise' }).tap();
    await expect(row).not.toHaveAttribute('data-open', /.*/);
    await expect.poll(async () => (await frameState(row)).opacity).toBe('0');
    const tops = await page.evaluate(() => (window as unknown as { __tops: number[] }).__tops);
    expect(new Set(tops.map((y) => Math.round(y)))).toEqual(new Set([Math.round(top)]));
  });

  test('Reduce Motion: open at once, no transform in flight, focus as today', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { search, row } = await picker(page);
    await search.tap();
    await expect(search).toBeFocused();
    await expect(row).toHaveAttribute('data-open', /.*/);
    expect((await frameState(row)).transform).toBe('none');
    expect((await animatedProps(row, true)).filter((p) => p !== 'opacity')).toEqual([]);
  });
});
