// PLAN PERF1 (G): the before and after clip for Rabah: the realistic phone (tests/helpers/perf1Walk.ts)
// jumping between the tabs and into History workouts, as a person would, recorded by Playwright.
// Only when asked: PERF1_RECORD=before|after (the video lands in /tmp/perf1-video/<label>.webm;
// ffmpeg makes reports/perf1/*.mp4 from it).
import { copyFileSync, mkdirSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { seedRealistic } from './helpers/perf1Walk';

const LABEL = process.env.PERF1_RECORD;
test.skip(!LABEL, 'a recording only (PERF1_RECORD=before|after)');
test.skip(() => test.info().project.name !== 'iPhone 15', 'recorded on the iPhone 15 project');
test.use({ video: { mode: 'on', size: { width: 393, height: 852 } } });

async function jump(page: Page) {
  const tab = (id: string) => page.getByTestId(`tab-${id}`).tap();
  const beat = () => page.waitForTimeout(700);
  for (const id of ['history', 'today', 'history', 'you', 'today', 'plan', 'history', 'today']) {
    await tab(id);
    await beat();
  }
  await tab('history');
  await beat();
  for (const n of [0, 2, 4]) {
    await page.getByTestId('history-row').nth(n).tap();
    await expect(page.getByTestId('history-set').first()).toBeVisible();
    await beat();
    await page.getByRole('link', { name: 'Back to History', exact: true }).tap();
    await beat();
  }
  await tab('today');
  await beat();
}

test('PERF1 recording: tabs and History workouts', async ({ page }) => {
  test.setTimeout(180_000);
  await seedRealistic(page);
  await page.reload();
  await expect(page.getByTestId('build-card')).toBeVisible();
  await page.waitForTimeout(2500);
  await jump(page);
  const video = page.video();
  await page.close();
  if (video) {
    mkdirSync('/tmp/perf1-video', { recursive: true });
    copyFileSync(await video.path(), `/tmp/perf1-video/${LABEL}.webm`);
  }
});
