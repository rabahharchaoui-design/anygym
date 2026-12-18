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
 * Tap to content on a return, held under load (the whole suite at 75% of the cores). The strict
 * check is the frame count: the first frame of the new screen already shows the content. On an idle
 * laptop a return lands in 10 to 50 ms; this leaves room for a loaded runner without letting a
 * skeleton frame (or a read that waits) through.
 */
const RETURN_MS = 120;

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
  expect(r.blankMs, say).toBe(0);
  expect(r.contentMs, say).toBeGreaterThan(0);
  // Its file was fetched ahead while idle: the slide never waits on it.
  expect(r.transitionMs, say).toBeLessThan(400);
});
