// PLAN PERF1 (G): screen switching on iPhone 15 and iPhone SE with a realistic history (150+ workouts,
// 30 runs, three gyms). Returning to Today and to History draws the content in the FIRST frame of the
// new screen (no skeleton, no blank, no frame without it), within RETURN_MS of the tap; the first push
// into a History workout never shows a blank page. Frame by frame from inside the page
// (tests/helpers/switchProbe.ts). The no stale data cases are tests/perf-perf1-fresh.spec.ts.
import { expect, test, type Page } from './fixtures';
import { seedRealistic } from './helpers/perf1Walk';
import { CONTENT, installSwitchProbe, measureSwitch, type SwitchResult } from './helpers/switchProbe';

test.describe.configure({ retries: 0 });
test.beforeEach(({}, info) => {
  test.skip(!['iPhone 15', 'iPhone SE'].includes(info.project.name), 'iPhone 15 and iPhone SE');
});

/**
 * The hold: the FIRST frame the new screen draws already shows its content (no skeleton, no blank,
 * no frame without it), every time. In milliseconds, on an idle laptop a return lands in 10 to 50 ms
 * (about one frame); with ten specs running at once the browser itself stalls for up to 200 ms
 * between frames (seen in the 20 times run), so the time bound is set at 250 ms: well over any
 * loaded frame, well under the 300 ms switch budget, and a read that waits still fails the frame rule.
 */
const RETURN_MS = 250;

async function phone(page: Page) {
  await page.addInitScript(installSwitchProbe);
  await seedRealistic(page);
  await page.reload();
  await expect(page.getByTestId('build-card').or(page.getByTestId('day-card-title'))).toBeVisible();
  await page.waitForTimeout(2000); // the idle preloads have run
}

const tab = (page: Page, id: string) => () => page.getByTestId(`tab-${id}`).tap();

function drawnAtOnce(r: SwitchResult, what: string) {
  const say = `${what}: ${JSON.stringify(r)}`;
  expect(r.skeletonMs, say).toBe(0);
  expect(r.blankMs, say).toBe(0);
  expect(r.emptyFrames, say).toBe(0);
  expect(r.contentMs, say).toBeGreaterThan(0);
  expect(r.contentMs, say).toBeLessThan(RETURN_MS);
}

test('returning to Today and to History draws their content in the first frame, no skeleton', async ({ page }) => {
  test.setTimeout(120_000);
  await phone(page);
  // First visits (these may read): History, then back to Today.
  await tab(page, 'history')();
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await tab(page, 'today')();
  await expect(page.getByTestId('build-card')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    for (const id of ['plan', 'you', 'run']) {
      await tab(page, id)();
      await page.waitForTimeout(300);
    }
    drawnAtOnce(await measureSwitch(page, tab(page, 'today'), CONTENT.today), `Today, return ${i + 1}`);
    await page.waitForTimeout(300);
    drawnAtOnce(await measureSwitch(page, tab(page, 'history'), CONTENT.history), `History, return ${i + 1}`);
    await page.waitForTimeout(300);
  }
  // Back from a workout to History is a return too.
  await page.getByTestId('history-row').first().tap();
  await expect(page.getByTestId('history-set').first()).toBeVisible();
  await page.waitForTimeout(400);
  drawnAtOnce(await measureSwitch(page, () => page.getByRole('link', { name: 'Back to History', exact: true }).tap(), CONTENT.history), 'History, Back from a workout');
});

test('the first push into a History workout is never a blank page', async ({ page }) => {
  await phone(page);
  await tab(page, 'history')();
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await page.waitForTimeout(400);
  const r = await measureSwitch(page, () => page.getByTestId('history-row').first().tap(), CONTENT.historyDetail);
  const say = JSON.stringify(r);
  // Its file was fetched ahead while idle: no wait page and no blank frame, ever.
  expect(r.blankMs, say).toBe(0);
  expect(r.contentMs, say).toBeGreaterThan(0);
});

/**
 * PLAN PERF1 (F): MP1's staggered entrance reads layout once per arrival (ui/entrance.ts walks the
 * blocks with getBoundingClientRect and getComputedStyle in a layout effect). Every such read made
 * during a push is timed: the first one pays the layout the slide's first frame needs anyway; all of
 * them together stay well under one frame.
 */
test('the entrance walk on a push reads layout in well under one frame', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __reads: { on: boolean; n: number; ms: number; first: number } };
    w.__reads = { on: false, n: 0, ms: 0, first: -1 };
    const time = <A extends unknown[], R>(fn: (...a: A) => R) =>
      function (this: unknown, ...a: A): R {
        if (!w.__reads.on) return fn.apply(this, a);
        const t = performance.now();
        const r = fn.apply(this, a);
        const d = performance.now() - t;
        if (w.__reads.first < 0) w.__reads.first = d;
        w.__reads.n++;
        w.__reads.ms += d;
        return r;
      };
    Element.prototype.getBoundingClientRect = time(Element.prototype.getBoundingClientRect);
    window.getComputedStyle = time(window.getComputedStyle);
  });
  await phone(page);
  await tab(page, 'history')();
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await page.waitForTimeout(400);
  const reads = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => Object.assign((window as unknown as { __reads: object }).__reads, { on: true, n: 0, ms: 0, first: -1 }));
    await page.getByTestId('history-row').nth(i).tap();
    await expect(page.getByTestId('history-set').first()).toBeVisible();
    await page.waitForFunction(() => !document.documentElement.dataset.nav);
    reads.push(await page.evaluate(() => {
      const r = (window as unknown as { __reads: { on: boolean; n: number; ms: number; first: number } }).__reads;
      r.on = false;
      return { n: r.n, ms: r.ms, first: r.first };
    }));
    await page.getByRole('link', { name: 'Back to History', exact: true }).tap();
    await expect(page.getByTestId('history-row').first()).toBeVisible();
    await page.waitForTimeout(400);
  }
  console.log(`perf1 entrance reads ${test.info().project.name}: ${JSON.stringify(reads)}`);
  for (const r of reads) expect(r.ms - Math.max(0, r.first), JSON.stringify(r)).toBeLessThan(8);
});
