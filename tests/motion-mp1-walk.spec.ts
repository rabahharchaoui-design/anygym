// PLAN MP1: walks the main funnel and records what every screen change and tap animates (the motion
// audit's numbers, reports/motion-audit.md) and, with MP1_VIDEO=1, a clip of it (reports/monolith/mp1).
// Runs only when asked: MP1_WALK=before|after npx playwright test tests/motion-mp1-walk.spec.ts --project="iPhone 15"
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { pastIntake, targetRow, waitForTargets } from './helpers/quick';
import { longest, offCompositor, probe, type Probe } from './helpers/motionProbe';
import { bar185, checkCurrent, exerciseView, navIdle, seedFinished } from './workout-helpers';

const WALK = process.env.MP1_WALK;
test.skip(!WALK, 'an audit walk only (MP1_WALK=before|after)');
test.skip(() => test.info().project.name !== 'iPhone 15', 'walked on the iPhone 15 project');
if (process.env.MP1_VIDEO) test.use({ video: { mode: 'on', size: { width: 393, height: 852 } } });

const OUT = 'reports/monolith/mp1';
type Row = { step: string; settledAt: number; longest: number; off: string[]; anims: Probe['anims']; error?: string };

async function walk(page: Page, rows: Row[], save: () => void) {
  const step = async (name: string, act: () => Promise<unknown>, ms = 900) => {
    console.log(`step: ${name}`);
    try {
      const done = await probe(page, ms);
      await act();
      const p = await done();
      rows.push({ step: name, settledAt: p.settledAt, longest: longest(p), off: offCompositor(p), anims: p.anims });
    } catch (e) {
      rows.push({ step: name, settledAt: -1, longest: 0, off: [], anims: [], error: String(e).slice(0, 200) });
    }
    save();
  };
  const tab = (label: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label });
  const back = () => page.getByRole('button', { name: /^Back/ }).locator('visible=true').first().tap();

  await pastIntake(page);
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 10, load: bar185 }] });
  await step('app open: Today', () => page.goto('./#/'));
  for (const t of ['Plan', 'Run', 'History', 'You', 'Today']) await step(`tab: to ${t}`, () => tab(t).tap());
  await step('You: open Gyms (push)', async () => (await tab('You').tap(), await navIdle(page), await page.getByTestId('settings-gyms').tap()));
  await step('Gyms: Back (pop)', back);
  await step('You: open Badges (push)', () => page.getByTestId('settings-badges').tap());
  await step('Badges: Back (pop)', back);
  await page.goto('./#/');
  await step('Today: Build a workout (push to Quick)', () => page.getByTestId('build-card').tap());
  await waitForTargets(page).catch(() => undefined);
  await step('Quick: tap a target (deck opens)', () => targetRow(page, 'push').tap(), 1100);
  await step('Quick deck: Back to the targets', back);
  await step('Quick: Back to Today (pop)', back);
  await page.goto('./#/');
  await step('Today: Quick workout (push to the workout)', async () => (await page.getByRole('button', { name: /Quick workout/ }).tap(), await expect(page).toHaveURL(/#\/workout\//)));
  await step('Workout: Add exercise sheet opens', () => page.getByRole('button', { name: '+ Add exercise' }).tap());
  await step('Add exercise: Add 1 (sheet closes)', async () => {
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    await sheet.getByRole('searchbox', { name: 'Search exercises' }).fill('back squat');
    await sheet.getByRole('button', { name: 'Barbell Back Squat', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Add 1' }).tap();
  });
  const view = exerciseView(page, 'barbell-back-squat');
  if (!(await view.isVisible().catch(() => false))) await step('Day list: open the exercise (push, name morph)', () => page.getByText('Barbell Back Squat').first().tap());
  await navIdle(page).catch(() => undefined);
  await step('Exercise: log a set (check, rest timer)', () => checkCurrent(view).tap(), 1200);
  await step('Exercise: Back to the list (pop)', () => page.getByRole('button', { name: 'Back to the list' }).tap());
  await step('Day list: Finish (finish screen, celebration)', () => page.getByRole('button', { name: 'Finish', exact: true }).tap(), 3000);
  await step('Finish: Done (to Today)', () => page.getByRole('button', { name: 'Done', exact: true }).tap());
  await step('tab: to History', () => tab('History').tap());
  await step('History: open a workout (push)', () => page.getByTestId('history-row').first().tap());
  await step('History workout: Back (pop)', back);
  await step('tab: to Plan', () => tab('Plan').tap());
}

for (const reduce of [false, true]) {
  test(`walk the funnel${reduce ? ' with Reduce Motion' : ''}`, async ({ page }) => {
    test.setTimeout(400_000);
    page.setDefaultTimeout(6000);
    if (reduce) await page.emulateMedia({ reducedMotion: 'reduce' });
    const rows: Row[] = [];
    mkdirSync(OUT, { recursive: true });
    const name = `walk-${WALK}${reduce ? '-reduced' : ''}`;
    await walk(page, rows, () => writeFileSync(`${OUT}/${name}.json`, `${JSON.stringify(rows, null, 1)}\n`));
    const video = page.video();
    await page.close();
    if (video && process.env.MP1_VIDEO) (mkdirSync("/tmp/mp1-video", { recursive: true }), copyFileSync(await video.path(), `/tmp/mp1-video/${name}.webm`));
  });
}
