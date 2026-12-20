// PLAN PERF1 (C): History's list read on its own: the first History open after the app starts, and a
// History open right after a write dropped the kept read (a workout started: a new session), with about
// 120 and about 500 seeded workouts. Only when asked: PERF1_HISTORY=<label> (prints, writes
// reports/perf1/raw/history-read-<label>.json). iPhone 15 WebKit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { seedHistory } from './helpers/history-fixture';
import { pastIntake } from './helpers/quick';
import { CONTENT, installSwitchProbe, measureSwitch } from './helpers/switchProbe';

const LABEL = process.env.PERF1_HISTORY;
test.skip(!LABEL, 'a measurement only (PERF1_HISTORY=before|after)');
test.skip(() => test.info().project.name !== 'iPhone 15', 'iPhone 15 only');
test.describe.configure({ mode: 'serial', retries: 0 });

const rows: Array<{ workouts: number; step: string; contentMs: number; skeletonMs: number; longestFrameMs: number }> = [];

async function measure(page: Page, weeks: number) {
  await page.addInitScript(installSwitchProbe);
  await pastIntake(page);
  await seedHistory(page, { weeks });
  await page.reload();
  await expect(page.getByTestId('build-card')).toBeVisible();
  await page.waitForTimeout(2500);
  const n = await page.evaluate(() => new Promise<number>((r) => { const q = indexedDB.open('anygym'); q.onsuccess = () => { const c = q.result.transaction('sessions').objectStore('sessions').count(); c.onsuccess = () => r(c.result); }; }));
  const tab = (id: string) => () => page.getByTestId(`tab-${id}`).tap();
  const say = (step: string, r: Awaited<ReturnType<typeof measureSwitch>>) => {
    rows.push({ workouts: n, step, contentMs: Math.round(r.contentMs), skeletonMs: Math.round(r.skeletonMs + r.blankMs), longestFrameMs: Math.round(r.longestFrameMs) });
    console.log(`perf1 history-read ${LABEL} ${n} workouts, ${step}: content ${Math.round(r.contentMs)} skeleton ${Math.round(r.skeletonMs)} gap ${Math.round(r.longestFrameMs)}`);
  };
  say('first History open', await measureSwitch(page, tab('history'), CONTENT.history, 3000));
  for (let i = 0; i < 2; i++) {
    await tab('today')();
    await page.waitForTimeout(600);
    // A write History reads: a workout starts (a new session), then the app goes back to Today.
    await page.getByTestId(i === 0 ? 'quick-card' : 'discard-empty').tap();
    if (i === 0) {
      await expect(page).toHaveURL(/#\/workout\//);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(400);
      const min = page.getByRole('button', { name: 'Minimize workout' }).first();
      if (await min.isVisible()) await min.tap();
      await expect(page.getByTestId('discard-empty')).toBeVisible();
    }
    await page.waitForTimeout(600);
    say(`History open after a write (${i === 0 ? 'workout started' : 'workout discarded'})`, await measureSwitch(page, tab('history'), CONTENT.history, 3000));
  }
}

test('History read with about 120 workouts', async ({ page }) => measure(page, 42));
test('History read with about 500 workouts', async ({ page }) => {
  test.setTimeout(180_000);
  await measure(page, 175);
  mkdirSync('reports/perf1/raw', { recursive: true });
  writeFileSync(`reports/perf1/raw/history-read-${LABEL}.json`, `${JSON.stringify(rows, null, 1)}\n`);
});
