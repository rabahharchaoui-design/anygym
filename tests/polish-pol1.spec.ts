// PLAN POL1 (the owner's request of Dec 18), pass 1 of the polish: navigation and list feel.
// 1. A screen comes back where it was scrolled (Back, a tab tapped again), in its first frame, and
//    never into another screen's place. 2. A skeleton hands over to the content with an opacity fade,
//    in the same box, only on a cold open. 3. A deleted row folds away and the rows below close the gap
//    by transform only; Undo opens it again. 4. Quick review: the dragged card lifts, the others part.
// Every one under Reduce Motion: nothing moves.
import { expect, test, type Locator, type Page } from './fixtures';
import { seedRealistic } from './helpers/perf1Walk';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { SAME_SPOT_MS } from '../src/lib/warmUpFold';
import { stillBox } from './helpers/touch';
import { bar185, dbAll, dbPut, navIdle, quickWith, seedFinished, usePlan } from './workout-helpers';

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
    // The calendar is its own file and changes the page's height when it lands: scrolled after it.
    await expect(page.getByTestId('history-calendar')).toBeVisible();
    expect(await scrollTo(page, 1400)).toBeGreaterThan(600);
    await watchFirstFrames(page);
    const row = await visibleRow(page, page.getByTestId('history-row'));
    const href = (await row.getAttribute('href'))!.replace(/^#/, '');
    // Where the list really was when the row was tapped (a tap may first bring its row fully into view).
    await main(page).evaluate((s) => s.addEventListener('click', () => ((window as unknown as { __tapTop: number }).__tapTop = s.scrollTop), { capture: true, once: true }));
    await row.tap();
    const at = await page.evaluate(() => (window as unknown as { __tapTop: number }).__tapTop);
    expect(at).toBeGreaterThan(400);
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
      // The page has stopped growing (a level line or a photo landing late) and the place is kept.
      await stillBox(page.getByTestId(open));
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
  type Rec = { props: string[]; ms: number; reveal: boolean; ghost: boolean; box: [number, number, number]; t: number; rest: boolean; fold: boolean };
  const w = window as unknown as { __pol1: { anims: Rec[]; skelFrames: number; skelBox: [number, number, number] | null; waitFrames: number; waitBox: [number, number, number] | null } };
  w.__pol1 = { anims: [], skelFrames: 0, skelBox: null, waitFrames: 0, waitBox: null } as typeof w.__pol1;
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
    w.__pol1.anims.push({ props, ms, reveal: this.hasAttribute('data-revealing'), ghost: this.hasAttribute('data-reveal-ghost'), box: [Math.round(r.top), Math.round(r.left), Math.round(r.width)], t: performance.now(), rest: !!this.closest('[class*="restLine"]'), fold: this.hasAttribute('data-collapse-ghost') || this.hasAttribute('data-collapse-move') });
    return animate.call(this, frames, opts);
  };
  const tick = () => {
    const s = Array.from(document.querySelectorAll('main [data-skeleton]')).find((e) => !e.closest('[data-reveal-ghost]'));
    if (s && s.getBoundingClientRect().height > 0) {
      const r = rel(s);
      w.__pol1.skelFrames++;
      w.__pol1.skelBox = [Math.round(r.top), Math.round(r.left), Math.round(r.width)];
    }
    const ws = document.querySelector('[data-testid="screen-wait"] [data-skeleton]');
    if (ws) {
      w.__pol1.waitFrames++;
      // Its place at rest (MP1's entrance may still be lifting it in): the box the app hands over.
      if (!ws.getAnimations().some((a) => a.playState === 'running')) {
        const r = rel(ws);
        w.__pol1.waitBox = [Math.round(r.top), Math.round(r.left), Math.round(r.width)];
      }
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

type Probe = { anims: { props: string[]; ms: number; reveal: boolean; ghost: boolean; fold: boolean; box: [number, number, number] }[]; skelFrames: number; skelBox: [number, number, number] | null; waitFrames: number; waitBox: [number, number, number] | null };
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
        // The rule is "up for about two frames" (ui/Reveal SEEN_MS); the probe counts whole frames, so
        // two or three frames sit on the line and are not judged.
        if (p.skelFrames >= 2 && p.skelFrames < 4) {
          cold++;
          continue;
        }
        if (p.skelFrames >= 4) {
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

    test.describe('wait page', () => {
    // The screen's file comes from the network, held by the test (never from the service worker's copy).
    test.use({ serviceWorkers: 'block' });
    test('the wait page of a pushed screen still loading: the screen fades in over its placeholder, its bar stays as it is', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      // Held from the very first load: a file fetched before (the idle preload) would come from the
      // browser's cache and never reach the route.
      let release = () => {};
      const held = new Promise<void>((r) => (release = r));
      await page.route(/\/assets\/BadgesScreen-[^/]+\.js$/, async (route) => {
        await held;
        await route.continue();
      });
      await pastIntake(page);
      await page.addInitScript(installProbe);
      await page.reload();
      await page.getByTestId('tab-you').tap();
      await page.getByTestId('settings-badges').tap();
      await expect(page.getByTestId('screen-wait')).toBeVisible();
      await expect.poll(async () => (await probe(page)).waitFrames).toBeGreaterThanOrEqual(3);
      // At rest (its entrance over), so the box it hands over can be compared.
      await expect.poll(async () => (await probe(page)).waitBox).not.toBeNull();
      release();
      await expect(page.getByTestId('screen-wait')).toHaveCount(0);
      await expect(page.locator('[data-reveal-ghost]')).toHaveCount(0);
      const p = await probe(page);
      const ghost = p.anims.find((a) => a.ghost);
      // The rule: a wait page that was really on screen (two frames or more) hands over; one gone sooner shows the screen at once.
      if (p.waitFrames < 2) {
        expect(ghost).toBeUndefined();
        return;
      }
      // The same box as last drawn (within a pixel of rounding).
      expect(ghost).toBeTruthy();
      ghost!.box.forEach((v, i) => expect(Math.abs(v - p.waitBox![i]!)).toBeLessThanOrEqual(1));
      expect(ghost?.props).toEqual(['opacity']);
      const ins = p.anims.filter((a) => a.reveal);
      expect(ins.length).toBeGreaterThan(0);
      for (const a of ins) expect(a.props).toEqual(['opacity']);
      // The bar (the same as the wait page's) is never faded.
      const bar = (await page.locator('main header').first().boundingBox())!;
      expect(ins.some((a) => Math.abs(a.box[0] - Math.round(bar.y)) < 1 && a.box[2] === Math.round(bar.width))).toBe(false);
    });
    });
  });
}

/** No script animation still running and no fold copy left (CSS loops such as a shimmer do not count). */
const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        // Short UI motion started by the app (the probe's record) that has not had its time yet; the rest
        // bar's line follows its clock all the time and is never a row moving.
        const p = (window as unknown as { __pol1: { anims: { ms: number; t: number; rest?: boolean }[] } }).__pol1;
        const now = performance.now();
        const busy = p.anims.filter((a) => !a.rest && a.ms > 0 && a.ms <= 1000 && now - a.t < a.ms + 60).length;
        return busy + document.querySelectorAll('[data-collapse-ghost],[data-collapse-move]').length;
      }),
    )
    .toBe(0);
const rects = (rows: Locator) => rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
const MOVING = ['transform', 'translate', 'scale', 'rotate'];

for (const reduce of [false, true]) {
  test.describe(`POL1 3: delete collapse${reduce ? ' (Reduce Motion)' : ''}`, () => {
    test.use({ reducedMotion: reduce ? 'reduce' : 'no-preference' });

    test('a set row folds away by transform and opacity only; Undo puts every row back where it was', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await usePlan(page);
      await seedFinished(page, { 'barbell-back-squat': Array.from({ length: 4 }, () => ({ reps: 10, load: bar185 })) });
      await page.addInitScript(installProbe);
      await page.reload();
      await page.getByRole('button', { name: 'Start', exact: true }).tap();
      await page.getByTestId('row-barbell-back-squat').tap();
      const view = page.getByTestId('exercise-barbell-back-squat');
      for (let i = 0; i < 3; i++) {
        if (i > 0) await page.waitForFunction((ms) => new Promise((r) => setTimeout(() => r(true), ms)), SAME_SPOT_MS + 30);
        await view.getByTestId('check-current').tap();
        await expect(view.getByTestId('set-row')).toHaveCount(i + 1);
      }
      await settled(page);
      const rows = view.locator('li:has([data-testid="set-row"]), li:has([data-testid="check-current"])');
      const before = await rects(rows);
      await view.getByTestId('set-row').first().tap();
      const edit = page.getByRole('dialog', { name: 'Edit set' });
      await expect(edit).toBeVisible();
      await settled(page);
      await resetProbe(page);
      await edit.getByRole('button', { name: 'Delete set' }).tap();
      await expect(view.getByTestId('set-row')).toHaveCount(2);
      await settled(page);
      const out = (await probe(page)).anims.filter((a) => a.ms > 0);
      // Nothing animates a size or a place in the layout: only transform and opacity.
      for (const a of out) expect(a.props.every((k) => k === 'opacity' || MOVING.includes(k)), a.props.join()).toBe(true);
      const moved = out.filter((a) => a.props.some((k) => MOVING.includes(k)));
      if (reduce) expect(moved).toEqual([]);
      else expect(moved.length, 'the rows below glide up').toBeGreaterThan(1);
      // At rest, the rows below are exactly where the plain layout puts them (no transform left).
      const left = await rows.evaluateAll((els) => els.map((e) => getComputedStyle(e).transform));
      expect(left.every((t) => t === 'none')).toBe(true);

      await resetProbe(page);
      await page.getByRole('button', { name: 'Undo', exact: true }).tap();
      await expect(view.getByTestId('set-row')).toHaveCount(3);
      await settled(page);
      const back = (await probe(page)).anims.filter((a) => a.ms > 0);
      for (const a of back) expect(a.props.every((k) => k === 'opacity' || MOVING.includes(k)), a.props.join()).toBe(true);
      if (reduce) expect(back.filter((a) => a.props.some((k) => MOVING.includes(k)))).toEqual([]);
      expect(await rects(rows)).toEqual(before);
    });

    test('a deleted gym row folds away on the list; Undo opens it again in its place', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await pastIntake(page);
      const gym = (await dbAll<Record<string, unknown> & { isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
      await dbPut(page, {
        gyms: [
          { ...gym, id: 'pol1-hotel', name: 'Hotel gym', isActive: false, lastUsedAt: Date.now() - 86_400_000 },
          { ...gym, id: 'pol1-home', name: 'Home gym', isActive: false, lastUsedAt: Date.now() - 2 * 86_400_000 },
        ],
      });
      await page.addInitScript(installProbe);
      await page.goto('./#/settings/gyms');
      await page.reload();
      const list = page.getByTestId('gyms-list');
      await expect(list.locator('button')).toHaveCount(3);
      const rows = list.locator('button');
      const before = await rects(rows);
      const below = page.getByTestId('settings-new-gym');
      const belowY = Math.round((await below.boundingBox())!.y);
      await page.getByTestId('gyms-row-pol1-hotel').tap();
      // The gym's page has landed (as a person sees it before tapping Delete).
      await navIdle(page);
      await stillBox(page.getByTestId('delete-gym'));
      await resetProbe(page);
      await page.getByTestId('delete-gym').tap();
      // Back on the list, which says what was deleted (the leaving row is drawn in the same moment).
      await expect(page.getByTestId('toast-text')).toContainText('Deleted');
      await expect(list).toBeVisible();
      await expect(list.locator('button')).toHaveCount(2);
      await expect(list.locator('[data-leaving]')).toHaveCount(0);
      await settled(page);
      const out = (await probe(page)).anims.filter((a) => a.ms > 0);
      for (const a of out) expect(a.props.every((k) => k === 'opacity' || MOVING.includes(k)), a.props.join()).toBe(true);
      const folds = out.filter((a) => a.fold);
      if (!reduce) expect(folds.length, 'the fold and the rows below').toBeGreaterThan(1);
      else expect(folds).toEqual([]);
      // The rows below sit where a plain drawing of two rows puts them.
      expect(Math.round((await below.boundingBox())!.y)).toBeLessThan(belowY);
      await resetProbe(page);
      await page.getByRole('button', { name: 'Undo' }).tap();
      await expect(list.locator('button')).toHaveCount(3);
      await settled(page);
      expect(await rects(rows)).toEqual(before);
      expect(Math.round((await below.boundingBox())!.y)).toBe(belowY);
    });
  });
}

/** Every frame for `ms`, the review rows' computed transforms (a row moving is a transform). */
const sampleRows = (page: Page, ms: number) =>
  page.evaluate(
    (ms) =>
      new Promise<string[][]>((resolve) => {
        const out: string[][] = [];
        const end = performance.now() + ms;
        const f = () => {
          out.push(Array.from(document.querySelectorAll<HTMLElement>('[data-testid="review-list"] li')).map((e) => getComputedStyle(e).transform));
          if (performance.now() < end) requestAnimationFrame(f);
          else resolve(out);
        };
        requestAnimationFrame(f);
      }),
    ms,
  );

for (const reduce of [false, true]) {
  test.describe(`POL1 3: Quick review remove${reduce ? ' (Reduce Motion)' : ''}`, () => {
    test.use({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
    test('a removed exercise folds away and the rows below glide up by transform; Undo puts it back in place', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await pastIntake(page);
      await page.goto('./#/quick?min=45');
      await waitForTargets(page);
      await pickTarget(page, 'chest');
      await stillBox(card(page));
      const rows = page.getByTestId('review-row');
      await page.locator('[data-scroller][data-review]').evaluate((s) => (s.scrollTop = s.scrollHeight));
      await stillBox(rows.last());
      const before = await rects(rows);
      const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')));
      const sampling = sampleRows(page, 400);
      await rows.nth(1).getByTestId('review-remove').click();
      const frames = await sampling;
      await expect(rows).toHaveCount(ids.length - 1);
      const still = (t: string) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';
      const moved = frames.filter((f) => f.some((t) => !still(t)));
      // Reduce Motion: nothing in flight. Motion's layout step may hold the old place for the one frame
      // of the change itself (a snap, not a movement): never two frames.
      if (reduce) expect(moved.length, JSON.stringify(moved.slice(0, 3))).toBeLessThanOrEqual(1);
      else expect(moved.length, 'the rows below glide').toBeGreaterThan(3);
      await stillBox(rows.last());
      // At rest the rows below are where a plain drawing puts them: one row's room higher (the page
      // itself may have scrolled back by as much, at its end).
      const after = await rects(rows);
      expect(after[1]! - after[0]!).toBe(before[1]! - before[0]!);
      expect(await rows.evaluateAll((els) => els.every((e) => ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(e).transform)))).toBe(true);
      await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo' }).click();
      await expect(rows).toHaveCount(ids.length);
      await stillBox(rows.last());
      expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')))).toEqual(ids);
      const rel = (r: number[]) => r.map((y) => y - r[0]!);
      expect(rel(await rects(rows))).toEqual(rel(before));
    });
  });
}

for (const reduce of [false, true]) {
  test.describe(`POL1 4: drag lift${reduce ? ' (Reduce Motion)' : ''}`, () => {
    test.use({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
    test('the picked-up card lifts, the others part by transform, it settles on the drop; the order is saved as before', async ({ page }) => {
      only();
      test.setTimeout(120_000);
      await pastIntake(page);
      await page.goto('./#/quick?min=45');
      await waitForTargets(page);
      await pickTarget(page, 'chest');
      await stillBox(card(page));
      const rows = page.getByTestId('review-row');
      await page.locator('[data-scroller][data-review]').evaluate((s) => (s.scrollTop = s.scrollHeight));
      await stillBox(rows.last());
      const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')));
      const h = (await rows.first().boundingBox())!.height;
      const handle = rows.last().getByTestId('review-handle');
      const hb = (await handle.boundingBox())!;
      // Down, then a slow drag up about two rows, sampled every frame while held.
      const seen = await handle.evaluate(
        async (el, p) => {
          const li = el.closest('li')!;
          const fire = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 43, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
          const scaleOf = (e: Element) => {
            const m = new DOMMatrix(getComputedStyle(e).transform);
            return Math.hypot(m.a, m.b);
          };
          const out = { maxScale: 1, siblingsMoved: false, lifted: false, shadowProp: '', shadowOpacity: 0 };
          const look = () => {
            out.maxScale = Math.max(out.maxScale, scaleOf(li));
            out.lifted ||= li.hasAttribute('data-dragging');
            const after = getComputedStyle(li, '::after');
            out.shadowProp = after.transitionProperty;
            out.shadowOpacity = Math.max(out.shadowOpacity, Number(after.opacity));
            for (const s of Array.from(li.parentElement!.children)) {
              if (s === li) continue;
              const t = getComputedStyle(s).transform;
              if (t !== 'none' && Math.abs(new DOMMatrix(t).f) >= 1) out.siblingsMoved = true;
            }
          };
          fire('pointerdown', p.y);
          for (let i = 1; i <= 30; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            fire('pointermove', p.y + (p.dy * i) / 30);
            look();
          }
          for (let i = 0; i < 20; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            look();
          }
          fire('pointerup', p.y + p.dy);
          return out;
        },
        { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2, dy: -h * 2.2 },
      );
      expect(seen.lifted).toBe(true);
      // The shadow is a layer whose opacity changes (never an animated box-shadow).
      expect(seen.shadowProp).toBe(reduce ? 'none' : 'opacity');
      expect(seen.shadowOpacity).toBeGreaterThan(0.9);
      if (reduce) expect(seen.maxScale).toBeCloseTo(1, 3);
      else {
        expect(seen.maxScale).toBeGreaterThan(1.02);
        expect(seen.maxScale).toBeLessThanOrEqual(1.031);
        expect(seen.siblingsMoved, 'the other rows part by transform').toBe(true);
      }
      // Settled: back to its size, no lift left, the order moved and kept (as before this pass).
      await stillBox(rows.last());
      await expect(page.locator('[data-dragging]')).toHaveCount(0);
      await expect.poll(() => rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')))).not.toEqual(ids);
      expect(await rows.evaluateAll((els) => els.every((e) => Math.abs(Math.hypot(new DOMMatrix(getComputedStyle(e).transform).a, new DOMMatrix(getComputedStyle(e).transform).b) - 1) < 0.001))).toBe(true);
    });
  });
}
