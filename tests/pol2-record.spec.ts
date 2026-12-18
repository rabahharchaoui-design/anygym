// PLAN POL2 (the owner's request of Dec 18, pass 2): records the four control moments as clips, before
// and after. Runs only when asked: PW_REC=before|after npx playwright test tests/pol2-record.spec.ts --project="iPhone 15"
// The clips land in reports/pol2/raw/<clip>-<before|after>.webm; ffmpeg joins them side by side (reports/pol2/*-before-after.mp4 and .gif).
import { copyFileSync, mkdirSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { addIdbSeams, holdNextSetWrite, releaseSetWrite } from './helpers/idb';
import { bar185, checkCurrent, exerciseView, navIdle, quickWith, seedFinished } from './workout-helpers';

const REC = process.env.PW_REC;
test.skip(!REC, 'a recording run only (PW_REC=before|after)');
test.skip(() => test.info().project.name !== 'iPhone 15', 'recorded on iPhone 15 only');
test.use({ video: { mode: 'on', size: { width: 393, height: 852 } } });

const beat = (page: Page, ms = 600) => page.waitForTimeout(ms);
const keep = async (page: Page, name: string) => {
  const video = page.video();
  await page.close();
  if (!video) return;
  mkdirSync('reports/pol2/raw', { recursive: true });
  copyFileSync(await video.path(), `reports/pol2/raw/${name}-${REC}.webm`);
};

test('clip: toggle squash', async ({ page }) => {
  await page.goto('./#/settings');
  const units = page.getByTestId('settings-units');
  await expect(units).toBeVisible();
  await units.scrollIntoViewIfNeeded();
  await beat(page, 900);
  for (const u of ['kg', 'lb', 'kg', 'lb']) {
    await units.getByRole('radio', { name: u, exact: true }).tap();
    await beat(page, 900);
  }
  const plates = page.getByRole('switch', { name: 'Colored plates' });
  for (let i = 0; i < 2; i++) {
    await plates.locator('xpath=..').tap();
    await beat(page, 900);
  }
  const distance = page.getByTestId('settings-distance');
  await distance.getByRole('radio', { name: 'mi', exact: true }).tap();
  await beat(page, 900);
  await distance.getByRole('radio', { name: 'km', exact: true }).tap();
  await beat(page, 1000);
  await keep(page, 'toggle');
});

test('clip: button to progress (a slow Finish)', async ({ page }) => {
  await addIdbSeams(page);
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 10, load: bar185 }, { reps: 10, load: bar185 }] });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await navIdle(page);
  await beat(page);
  await holdNextSetWrite(page);
  await checkCurrent(view).tap();
  await beat(page, 300);
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await beat(page, 1600);
  await releaseSetWrite(page);
  await expect(page).toHaveURL(/\/done$/);
  await beat(page, 1200);
  await keep(page, 'progress');
});

test('clip: origin-aware sheets and menus', async ({ page }) => {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view).toBeVisible();
  await navIdle(page);
  await beat(page);
  const more = page.getByRole('button', { name: 'More for Barbell Back Squat' });
  for (let i = 0; i < 2; i++) {
    await more.tap();
    const menu = page.getByRole('dialog', { name: 'Barbell Back Squat options' });
    await expect(menu).toHaveAttribute('data-state', 'open');
    await beat(page, 700);
    await page.getByTestId('sheet-scrim').tap({ position: { x: 20, y: 60 } });
    await expect(menu).toHaveCount(0);
    await beat(page, 600);
  }
  await keep(page, 'origin');
});

test('clip: search expand', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  const sheet = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(page.getByTestId('workout-title')).toBeVisible();
  if (!(await sheet.isVisible())) await page.getByRole('button', { name: '+ Add exercise' }).tap();
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await beat(page, 900);
  const search = sheet.getByRole('searchbox', { name: 'Search exercises' });
  await search.tap();
  await beat(page, 500);
  await search.pressSequentially('squat', { delay: 90 });
  await beat(page, 700);
  await search.fill('');
  await sheet.getByRole('heading', { name: 'Add exercise' }).tap();
  await beat(page, 900);
  await search.tap();
  await beat(page, 900);
  await keep(page, 'search');
});
