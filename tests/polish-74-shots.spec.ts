// PLAN 7.4: before and after pictures of the design polish pass. Walks the fit audit's scenes
// (tests/helpers/fitScenes/) and saves a picture of the chosen screens to reports/7.4/<SHOTS_74>/.
// Not part of the normal suite:
//   SHOTS_74=before PW_PORT=4676 npx playwright test tests/polish-74-shots.spec.ts --workers=1 --project="iPhone 15"
import { test, type Page } from './fixtures';
import * as S from './helpers/fitScenes';
import type { Step } from './helpers/fitScenes';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

test.setTimeout(180_000);
test.use({ reducedMotion: 'reduce' });

const LABEL = process.env.SHOTS_74;
const PHONES = ['iPhone 15', 'iPhone SE'];

/** Every screen pictured on iPhone 15; the starred ones on iPhone SE as well (the main tabs and the empty states). */
const PICK: Record<string, boolean> = {
  'History (empty)': true,
  'History list and calendar': true,
  'History workout detail': false,
  'History and records (one exercise)': false,
  'History run detail': false,
  'Run records': false,
  'Quick target pick': true,
  'Quick deck and review': false,
  'Builder deck': false,
  'Today (new user)': true,
  'Today (mid plan)': true,
  'Change day sheet': false,
  'Today (rest day)': false,
  'Plan tab': true,
  'Plan viewer': false,
  'Run start': true,
  'Run goal sheet (distance)': false,
  'Run summary': false,
  'You': true,
  'Badges': true,
  'Gyms': false,
  'Gym detail': false,
  'Equipment weights': false,
  'Load error (Today)': true,
  'Workout day list': true,
  'Exercise screen (first view)': true,
  'Weight picker sheet': false,
  'Exercise menu': false,
  'Swap sheet': false,
  'Add exercise picker': false,
  'Discard workout? sheet': false,
  'Finish (FIT1, a rich plan day)': true,
  'Onboarding: goal': true,
  'Plan reveal': false,
  'Welcome tour on the first Today': false,
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const shot: Step = async (page: Page, screen: string) => {
  // Also for a screen with no picture: a sheet closed as fast as this would be the same double tap to the app (its tap guard).
  await page.waitForTimeout(400);
  const phone = test.info().project.name;
  if (!(screen in PICK)) return;
  if (phone === 'iPhone SE' && !PICK[screen]) return;
  const dir = join('reports', '7.4', LABEL!);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${slug(screen)}-${slug(phone)}.png`), scale: 'css' });
};

test.beforeEach(() => {
  test.skip(!LABEL, 'pictures only (SHOTS_74=before|after)');
  test.skip(!PHONES.includes(test.info().project.name), 'iPhone 15 and iPhone SE only');
});

test.describe('fresh phone', () => {
  test.use({ intake: 'fresh' });
  test('onboarding', async ({ page }) => S.onboarding(page, shot));
});
test('Today', async ({ page }) => S.today(page, shot));
test('rest day', async ({ page }) => S.restDay(page, shot));
test('workout', async ({ page }) => S.workout(page, shot));
test.describe('confirmations', () => {
  test.use({ finishAsk: 'ask' });
  test('workout sheets', async ({ page }) => S.workoutSheets(page, shot));
});
test('finish', async ({ page }) => S.finish(page, shot));
test('quick', async ({ page }) => S.quick(page, shot));
test('builder', async ({ page }) => S.builder(page, shot));
test('plans', async ({ page }) => S.plans(page, shot));
test('run', async ({ page, context }) => S.run(page, context, shot));
test('run summary', async ({ page }) => S.runSummary(page, shot));
test('history', async ({ page }) => S.history(page, shot));
test('you', async ({ page }) => S.you(page, shot));
test('gyms', async ({ page }) => S.gyms(page, shot));
test('errors', async ({ page }) => S.errors(page, shot));
