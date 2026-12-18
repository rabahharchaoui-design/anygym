// PLAN POL2 (the owner's request of Dec 18, pass 2): control micro-interactions. Toggle squash, button
// to progress, origin-aware sheets and menus, search expand. Transform and opacity only, Reduce Motion
// respected, and nothing about what is saved or when changes.
import { expect, test, type Locator, type Page } from './fixtures';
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
    const box = await finish.boundingBox();
    await holdNextSetWrite(page);
    await checkCurrent(view).tap();
    await watchBusy(page);
    await finish.tap();
    // Finish waits for the set still saving (PLAN SV1): the button says so and shows the bar.
    await expect(finish).toHaveAttribute('aria-busy', 'true');
    await expect(finish.locator('[data-busy-bar]')).toBeVisible();
    const during = await finish.boundingBox();
    expect(during).toEqual(box);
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
    expect(await finish.locator('span').first().evaluate((el) => getComputedStyle(el.querySelector('span') ?? el).opacity)).toBe('1');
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
