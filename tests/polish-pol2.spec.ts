// PLAN POL2 (the owner's request of Dec 18, pass 2): control micro-interactions. Toggle squash, button
// to progress, origin-aware sheets and menus, search expand. Transform and opacity only, Reduce Motion
// respected, and nothing about what is saved or when changes.
import { expect, test, type Locator, type Page } from './fixtures';
import { dbAll } from './workout-helpers';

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
