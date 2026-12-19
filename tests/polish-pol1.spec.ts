// PLAN POL1 (the owner's request of Dec 18), pass 1 of the polish: navigation and list feel.
// 1. A screen comes back where it was scrolled (Back, a tab tapped again), in its first frame, and
//    never into another screen's place. 2. A skeleton hands over to the content with an opacity fade,
//    in the same box, only on a cold open. 3. A deleted row folds away and the rows below close the gap
//    by transform only; Undo opens it again. 4. Quick review: the dragged card lifts, the others part.
// Every one under Reduce Motion: nothing moves.
import { expect, test, type Locator, type Page } from './fixtures';
import { seedRealistic } from './helpers/perf1Walk';
import { pastIntake } from './helpers/quick';
import { stillBox } from './helpers/touch';
import { navIdle, quickWith, usePlan } from './workout-helpers';

const ON = ['iPhone 15', 'iPhone SE'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15 and iPhone SE');

const main = (page: Page) => page.locator('main[data-scroller]');
const topOf = (l: Locator) => l.evaluate((el) => el.scrollTop);

/**
 * Records the scrollTop of each new screen layer in its first painted frame (window.__firstTops, by
 * route), so a restore that lands a frame late (a visible jump) is caught.
 */
async function watchFirstFrames(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __firstTops: Record<string, number> };
    w.__firstTops = {};
    new MutationObserver((list) => {
      for (const m of list)
        for (const n of Array.from(m.addedNodes)) {
          if (!(n instanceof HTMLElement)) continue;
          const layers = n.matches('main[data-scroller]') ? [n] : Array.from(n.querySelectorAll<HTMLElement>('main[data-scroller]'));
          for (const layer of layers) {
            const route = location.hash.replace(/^#/, '') || '/';
            requestAnimationFrame(() => (w.__firstTops[route] = layer.scrollTop));
          }
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
}
const firstTop = (page: Page, route: string) => page.evaluate((r) => (window as unknown as { __firstTops: Record<string, number> }).__firstTops[r], route);

/** Lets `n` frames pass (the kept place is noted once a frame). */
const frames = (page: Page, n = 2) => page.evaluate((k) => new Promise<void>((r) => { const f = (i: number) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(k); }), n);

/** Scrolls the screen to `y` (or as far as it goes) and lets the place be kept. */
async function scrollTo(page: Page, y: number): Promise<number> {
  const at = await main(page).evaluate((s, top) => {
    s.scrollTop = Math.min(top, s.scrollHeight - s.clientHeight);
    s.dispatchEvent(new Event('scroll'));
    return s.scrollTop;
  }, y);
  await frames(page);
  return at;
}

/** A row of `rows` whole inside the screen (above the tab bar). */
async function visibleRow(page: Page, rows: Locator): Promise<Locator> {
  const vh = page.viewportSize()!.height;
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const b = await rows.nth(i).boundingBox();
    if (b && b.y > 120 && b.y + b.height < vh - 140) return rows.nth(i);
  }
  throw new Error('no row whole on screen');
}

test.describe('POL1 1: scroll position kept', () => {
  test('History: Back from a workout and a tab switch come back to the place, in the first frame; a push starts at the top; the same tab again goes to the top', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await seedRealistic(page);
    await page.reload();
    await page.getByTestId('tab-history').tap();
    await expect(page.getByTestId('history-row').nth(20)).toBeAttached();
    const at = await scrollTo(page, 1400);
    expect(at).toBeGreaterThan(600);
    await watchFirstFrames(page);
    const row = await visibleRow(page, page.getByTestId('history-row'));
    const href = (await row.getAttribute('href'))!.replace(/^#/, '');
    await row.tap();
    await expect(page.getByTestId('history-set').first()).toBeVisible();
    await navIdle(page);
    // A pushed screen is a fresh visit: its own top, never History's place.
    expect(await topOf(main(page))).toBe(0);
    expect(await firstTop(page, href)).toBe(0);
    await page.getByRole('link', { name: 'Back to History', exact: true }).tap();
    await expect(page.getByTestId('history-row').first()).toBeAttached();
    await navIdle(page);
    expect(Math.abs((await topOf(main(page))) - at)).toBeLessThanOrEqual(3);
    expect(Math.abs((await firstTop(page, '/history'))! - at), 'restored in the first frame').toBeLessThanOrEqual(3);
    // The compact bar is up in that frame too (the large title is not drawn over the rows).
    await expect(page.locator('header[data-compact="true"]')).toHaveCount(1);

    // A tab switch: Plan is its own (top), History comes back to its place.
    await page.getByTestId('tab-plan').tap();
    await expect(page).toHaveURL(/#\/plans$/);
    expect(await topOf(main(page))).toBe(0);
    await page.getByTestId('tab-history').tap();
    await expect(page).toHaveURL(/#\/history$/);
    expect(Math.abs((await topOf(main(page))) - at)).toBeLessThanOrEqual(3);

    // The same tab tapped again: back to the top, and the place is forgotten.
    await page.getByTestId('tab-history').tap();
    await expect.poll(() => topOf(main(page))).toBe(0);
    await page.getByTestId('tab-plan').tap();
    await page.getByTestId('tab-history').tap();
    await expect(page).toHaveURL(/#\/history$/);
    expect(await topOf(main(page))).toBe(0);
  });

  test('You, Badges and Gyms: Back to You comes back to its place', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await seedRealistic(page);
    await page.reload();
    await page.getByTestId('tab-you').tap();
    await expect(page.getByTestId('settings-gyms')).toBeVisible();
    const at = await scrollTo(page, 260);
    test.skip(at < 20, 'You fits the screen here');
    for (const [open, back] of [
      ['settings-badges', 'Back to You'],
      ['settings-gyms', 'Back to You'],
    ] as const) {
      // Clear of the top bar, so the tap itself never scrolls the page.
      await page.getByTestId(open).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await frames(page);
      const here = await topOf(main(page));
      await page.getByTestId(open).tap();
      await navIdle(page);
      expect(await topOf(main(page))).toBe(0);
      await page.getByRole('link', { name: back, exact: true }).first().tap();
      await expect(page.getByTestId(open)).toBeVisible();
      await navIdle(page);
      expect(Math.abs((await topOf(main(page))) - here)).toBeLessThanOrEqual(3);
    }
  });

  test('the workout list after an exercise', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await usePlan(page);
    await page.getByRole('button', { name: 'Start', exact: true }).tap();
    const list = page.locator('main[aria-label]').filter({ has: page.getByTestId('workout-title') });
    await expect(list).toBeVisible();
    const rows = page.locator('button[data-row]');
    const row = rows.nth(Math.floor((await rows.count()) / 2));
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await stillBox(row);
    const at = await list.evaluate((s) => s.scrollTop);
    test.skip(at < 20, 'the day list fits the screen here');
    const rowId = (await row.getAttribute('data-row'))!;
    const rowY = (await row.boundingBox())!.y;
    await row.tap();
    await expect(page.getByTestId('log-set')).toBeVisible();
    await navIdle(page);
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    await expect(list).toBeVisible();
    // The row it left from is where it was on the screen (the list kept by its rows: a line above it may
    // have changed with the set logged, so the plain offset can differ).
    const back = page.locator(`button[data-row="${rowId}"]`).first();
    await expect.poll(async () => Math.abs((await back.boundingBox())!.y - rowY)).toBeLessThanOrEqual(3);
    expect(await list.evaluate((s) => s.scrollTop)).toBeGreaterThan(20);

  });

  test('the exercise picker opened again in the same workout', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await quickWith(page, [['incline bench', 'Barbell Incline Bench Press']]);
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    // Scrolled, closed, opened again in this workout: the same place.
    const addButton = page.getByRole('button', { name: '+ Add exercise' });
    await addButton.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await addButton.tap();
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    await expect(sheet.getByRole('region', { name: 'All' }).or(sheet.locator('section').last())).toBeVisible();
    const body = sheet.locator('[data-scroll-spot]').locator('xpath=ancestor::*[contains(@class, "scrollBody")][1]');
    const was = await body.evaluate((s) => {
      s.scrollTop = 900;
      s.dispatchEvent(new Event('scroll'));
      return s.scrollTop;
    });
    expect(was).toBeGreaterThan(100);
    await frames(page);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await addButton.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await addButton.tap();
    await expect(sheet).toBeVisible();
    await expect.poll(() => body.evaluate((s) => s.scrollTop)).toBeGreaterThan(was - 4);
    expect(Math.abs((await body.evaluate((s) => s.scrollTop)) - was)).toBeLessThanOrEqual(3);
  });
});

/**
 * Records every WAAPI animation the page starts (what it animates, on what, how long) and, once a
 * frame, the skeleton on screen (window.__pol1). Installed before the app loads.
 */
function installProbe() {
  type Rec = { props: string[]; ms: number; reveal: boolean; ghost: boolean; box: [number, number, number]; t: number };
  const w = window as unknown as { __pol1: { anims: Rec[]; skelFrames: number; skelBox: [number, number, number] | null } };
  w.__pol1 = { anims: [], skelFrames: 0, skelBox: null };
  const rel = (el: Element) => {
    const r = el.getBoundingClientRect();
    const m = el.closest('main')?.getBoundingClientRect();
    return { top: r.top - (m?.top ?? 0), left: r.left - (m?.left ?? 0), width: r.width };
  };
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (this: Element, frames: Keyframe[] | PropertyIndexedKeyframes | null, opts?: number | KeyframeAnimationOptions) {
    const list = Array.isArray(frames) ? frames : frames ? [frames as Keyframe] : [];
    const props = [...new Set(list.flatMap((f) => Object.keys(f).filter((k) => !['offset', 'easing', 'composite'].includes(k))))];
    const ms = typeof opts === 'number' ? opts : Number(opts?.duration ?? 0);
    // In the screen's own space (a tab's rise moves the whole layer while it lands).
    const r = rel(this);
    w.__pol1.anims.push({ props, ms, reveal: this.hasAttribute('data-revealing'), ghost: this.hasAttribute('data-reveal-ghost'), box: [Math.round(r.top), Math.round(r.left), Math.round(r.width)], t: performance.now() });
    return animate.call(this, frames, opts);
  };
  const tick = () => {
    const s = document.querySelector('main [data-skeleton]');
    if (s && s.getBoundingClientRect().height > 0) {
      const r = rel(s);
      w.__pol1.skelFrames++;
      w.__pol1.skelBox = [Math.round(r.top), Math.round(r.left), Math.round(r.width)];
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Holds the app's reads of `stores` (every store when empty) for `ms` (a side connection's empty readwrite transaction): a cold read, for sure. */
const holdReads = (page: Page, stores: string[], ms: number) =>
  page.evaluate(
    ({ stores, ms }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const names = stores.length ? stores : Array.from(db.objectStoreNames);
          const tx = db.transaction(names, 'readwrite');
          const end = performance.now() + ms;
          const spin = () => {
            if (performance.now() < end) tx.objectStore(names[0]!).count().onsuccess = spin;
          };
          spin();
          tx.oncomplete = () => db.close();
          resolve();
        };
      }),
    { stores, ms },
  );

type Probe = { anims: { props: string[]; ms: number; reveal: boolean; ghost: boolean; box: [number, number, number] }[]; skelFrames: number; skelBox: [number, number, number] | null };
const probe = (page: Page) => page.evaluate(() => (window as unknown as { __pol1: Probe }).__pol1);
const resetProbe = (page: Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __pol1: Probe }).__pol1;
    p.anims = [];
    p.skelFrames = 0;
    p.skelBox = null;
  });

for (const reduce of [false, true]) {
  test.describe(`POL1 2: skeleton handoff${reduce ? ' (Reduce Motion)' : ''}`, () => {
    test.use({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
    test('a cold History and a lift fade in over their skeleton in its box; a warm return shows at once', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await seedRealistic(page);
      await page.addInitScript(installProbe);
      await page.reload();
      await expect(page.getByTestId('tab-history')).toBeVisible();
      // History's own file is here (the idle preload), so only its read is waited for.
      await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((e) => /HistoryScreen-[^/]+\.js$/.test(e.name)))).toBe(true);
      await resetProbe(page);
      let cold = 0;
      const READS: string[] = [];
      for (const open of [
        async () => {
          await holdReads(page, READS, 500);
          await page.getByTestId('tab-history').tap();
        },
        async () => {
          await page.getByTestId('history-row').first().tap();
          await expect(page.getByTestId('history-set').first()).toBeVisible();
          await navIdle(page);
          await resetProbe(page);
          await holdReads(page, READS, 500);
          await page.locator('a[href*="history/exercise/"]').first().tap();
        },
      ]) {
        await open();
        await expect(page.locator('main [data-skeleton]')).toHaveCount(0);
        await expect(page.locator('[data-reveal-ghost]')).toHaveCount(0);
        const p = await probe(page);
        const reveals = p.anims.filter((a) => a.reveal || a.ghost);
        // Opacity only, a token's length, never a transform.
        for (const a of reveals) {
          expect(a.props).toEqual(['opacity']);
          expect(a.ms).toBeGreaterThanOrEqual(120);
          expect(a.ms).toBeLessThanOrEqual(160);
        }
        if (reduce) expect(p.anims.filter((a) => a.ms > 0 && a.props.some((k) => k === 'transform' || k === 'translate' || k === 'scale'))).toEqual([]);
        console.log('POL1 open', JSON.stringify({ f: p.skelFrames, sk: p.skelBox, r: reveals }));
        if (p.skelFrames >= 2) {
          cold++;
          const ghost = reveals.find((a) => a.ghost);
          expect(ghost, 'the skeleton copy fades out').toBeTruthy();
          expect(reveals.some((a) => a.reveal), 'the content fades in').toBe(true);
          // The same box: the copy sits exactly where the skeleton was, the content starts there.
          expect(ghost!.box).toEqual(p.skelBox);
          const first = reveals.find((a) => a.reveal)!;
          expect(Math.abs(first.box[0] - p.skelBox![0])).toBeLessThanOrEqual(1);
          expect(first.box[1]).toBe(p.skelBox![1]);
        } else expect(reveals).toEqual([]);
      }
      // History's read was held, so its skeleton was on screen; the lift's may already be kept (PERF1).
      expect(cold, 'History showed its skeleton').toBeGreaterThanOrEqual(1);

      // Warm: History again (Back, a tab): no skeleton, no fade.
      for (const again of [
        async () => {
          await page.getByTestId('tab-plan').tap();
          await expect(page).toHaveURL(/#\/plans$/);
          await resetProbe(page);
          await page.getByTestId('tab-history').tap();
        },
        async () => {
          await page.getByTestId('history-row').nth(1).tap();
          await expect(page.getByTestId('history-set').first()).toBeVisible();
          await resetProbe(page);
          await page.getByRole('link', { name: 'Back to History', exact: true }).tap();
        },
      ]) {
        await resetProbe(page);
        await again();
        await expect(page).toHaveURL(/#\/history/);
        await expect(page.getByTestId('history-row').first()).toBeVisible();
        await navIdle(page);
        const p = await probe(page);
        expect(p.skelFrames).toBe(0);
        expect(p.anims.filter((a) => a.reveal || a.ghost)).toEqual([]);
      }
    });

    test('the wait page of a pushed screen still loading: the screen fades in over its placeholder, its bar stays as it is', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await pastIntake(page);
      let release = () => {};
      const held = new Promise<void>((r) => (release = r));
      await page.route(/\/assets\/BadgesScreen-[^/]+\.js$/, async (route) => {
        await held;
        await route.continue();
      });
      await page.addInitScript(installProbe);
      await page.reload();
      await page.getByTestId('tab-you').tap();
      await page.getByTestId('settings-badges').tap();
      await expect(page.getByTestId('screen-wait')).toBeVisible();
      await expect.poll(async () => (await probe(page)).skelFrames).toBeGreaterThanOrEqual(2);
      const box = (await probe(page)).skelBox;
      await resetProbe(page);
      release();
      await expect(page.getByTestId('screen-wait')).toHaveCount(0);
      await expect(page.locator('[data-reveal-ghost]')).toHaveCount(0);
      const p = await probe(page);
      const ghost = p.anims.find((a) => a.ghost);
      expect(ghost?.box).toEqual(box);
      expect(ghost?.props).toEqual(['opacity']);
      const ins = p.anims.filter((a) => a.reveal);
      expect(ins.length).toBeGreaterThan(0);
      for (const a of ins) expect(a.props).toEqual(['opacity']);
      // The bar (the same as the wait page's) is never faded.
      const bar = (await page.locator('main header').first().boundingBox())!;
      expect(ins.some((a) => Math.abs(a.box[0] - Math.round(bar.y)) < 1 && a.box[2] === Math.round(bar.width))).toBe(false);
    });
  });
}
