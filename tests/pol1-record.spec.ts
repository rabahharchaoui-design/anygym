// PLAN POL1 (the owner's request of Dec 18): the before and after clips of pass 1, recorded by
// Playwright on the iPhone 15 project. Only when asked: POL1_RECORD=before|after (each clip lands in
// /tmp/pol1-video/<label>-<clip>.webm; scripts/pol1-clips.sh makes reports/pol1/*.mp4 and *.gif).
import { copyFileSync, mkdirSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { seedRealistic } from './helpers/perf1Walk';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { dragRowUp, reviewIds } from './helpers/reviewDrag';
import { stillBox } from './helpers/touch';
import { SAME_SPOT_MS } from '../src/lib/warmUpFold';
import { bar185, dbAll, dbPut, seedFinished, usePlan } from './workout-helpers';

const LABEL = process.env.POL1_RECORD;
test.skip(!LABEL, 'a recording only (POL1_RECORD=before|after)');
test.skip(() => test.info().project.name !== 'iPhone 15', 'recorded on the iPhone 15 project');
test.use({ video: { mode: 'on', size: { width: 393, height: 852 } } });

const beat = (page: Page, ms = 700) => page.waitForTimeout(ms);

async function keep(page: Page, clip: string) {
  const video = page.video();
  await page.close();
  if (!video) return;
  mkdirSync('/tmp/pol1-video', { recursive: true });
  copyFileSync(await video.path(), `/tmp/pol1-video/${LABEL}-${clip}.webm`);
}

test('scroll: back to a scrolled History list', async ({ page }) => {
  test.setTimeout(180_000);
  await seedRealistic(page);
  await page.reload();
  await page.getByTestId('tab-history').tap();
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await beat(page, 1500);
  const scroller = page.locator('main[data-scroller]');
  for (let i = 1; i <= 6; i++) {
    await scroller.evaluate((s, y) => s.scrollTo({ top: y, behavior: 'smooth' }), i * 260);
    await beat(page, 250);
  }
  await beat(page);
  const row = page.getByTestId('history-row').nth(12);
  await row.tap();
  await expect(page.getByTestId('history-set').first()).toBeVisible();
  await beat(page, 1000);
  await page.getByRole('link', { name: 'Back to History', exact: true }).tap();
  await beat(page, 1500);
  await page.getByTestId('tab-plan').tap();
  await beat(page);
  await page.getByTestId('tab-history').tap();
  await beat(page, 1500);
  await keep(page, 'scroll');
});

test('skeleton: first opens', async ({ page }) => {
  test.setTimeout(180_000);
  await seedRealistic(page);
  // A cold History: the app opened on Today, History never drawn yet.
  await page.reload();
  await beat(page, 1200);
  await page.getByTestId('tab-history').tap();
  await beat(page, 1500);
  // A lift's History and records, first open.
  await page.getByTestId('history-row').first().tap();
  await expect(page.getByTestId('history-set').first()).toBeVisible();
  await beat(page);
  const lift = page.locator('a[href*="history/exercise/"]').first();
  await lift.tap();
  await beat(page, 1800);
  await keep(page, 'skeleton');
});

test('delete: a set and a gym row', async ({ page }) => {
  test.setTimeout(180_000);
  await usePlan(page);
  await seedFinished(page, { 'barbell-back-squat': Array.from({ length: 4 }, () => ({ reps: 10, load: bar185 })) });
  const gym = (await dbAll<Record<string, unknown> & { isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, {
    gyms: [
      { ...gym, id: 'pol1-hotel', name: 'Hotel gym', isActive: false, lastUsedAt: Date.now() - 86_400_000 },
      { ...gym, id: 'pol1-home', name: 'Home gym', isActive: false, lastUsedAt: Date.now() - 2 * 86_400_000 },
    ],
  });
  await page.reload();
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId('row-barbell-back-squat').tap();
  const view = page.getByTestId('exercise-barbell-back-squat');
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.waitForTimeout(SAME_SPOT_MS + 30);
    await view.getByTestId('check-current').tap();
    await expect(view.getByTestId('set-row')).toHaveCount(i + 1);
  }
  await beat(page, 1000);
  // A full swipe left on set 1 (pointer events, as a finger).
  const b = (await view.getByTestId('set-row').nth(0).boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 16; i++) await page.mouse.move(b.x + b.width * 0.8 - i * 20, b.y + b.height / 2);
  await page.mouse.up();
  await expect(view.getByTestId('set-row')).toHaveCount(2);
  await beat(page, 1200);
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(view.getByTestId('set-row')).toHaveCount(3);
  await beat(page, 1200);
  // A gym row: You, Gyms, the hotel, Delete, back on the list (Undo there).
  await page.goto('./#/settings/gyms');
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  await beat(page);
  await page.getByTestId('gyms-row-pol1-hotel').tap();
  await beat(page);
  await page.getByTestId('delete-gym').tap();
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  await beat(page, 1500);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await beat(page, 1500);
  await keep(page, 'delete');
});

test('lift: reorder in Quick review', async ({ page }) => {
  test.setTimeout(180_000);
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));
  const scroller = page.locator('[data-scroller][data-review]');
  await scroller.evaluate((s) => s.scrollTo({ top: s.scrollHeight, behavior: 'smooth' }));
  await beat(page, 1000);
  const rows = page.getByTestId('review-row');
  const h = (await rows.first().boundingBox())!.height;
  const handle = rows.last().getByTestId('review-handle');
  const hb = (await handle.boundingBox())!;
  // A slow drag up two places, held for a moment mid way, then dropped.
  await handle.evaluate(
    async (el, p) => {
      const fire = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
      fire('pointerdown', p.y);
      for (let i = 1; i <= 40; i++) {
        await new Promise((r) => setTimeout(r, 30));
        fire('pointermove', p.y + (p.dy * i) / 40);
      }
      await new Promise((r) => setTimeout(r, 600));
      fire('pointerup', p.y + p.dy);
    },
    { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2, dy: -h * 2.2 },
  );
  await beat(page, 1200);
  await dragRowUp(page, (await reviewIds(page))[1]!);
  await beat(page, 1200);
  await keep(page, 'lift');
});
