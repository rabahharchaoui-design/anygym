// PLAN FIT2 (the owner, Dec 17 1:15 and 1:17 AM, FIT-ALL): the fit audit of every screen. Visits every screen
// and sheet on iPhone SE, iPhone 15 and iPhone 17 Pro Max with realistic data and writes one line per
// screen and phone to reports/fit/audit-<FIT_LABEL>.jsonl (helpers/fit.ts measures); the table in
// reports/fit-audit.md is made from it by scripts/fit-audit-table.mjs. Not part of the normal suite:
//   FIT_AUDIT=1 FIT_LABEL=before PW_NO_BUILD=1 PW_PORT=4711 npx playwright test tests/fit-audit-fit2.spec.ts
// The pass/fail checks of the MUST FIT screens are tests/fit-fit2.spec.ts.
import { test } from './fixtures';
import { audit, onlyFitPhones } from './helpers/fit';
import * as S from './helpers/fitScenes';

test.setTimeout(150_000);
test.beforeEach(() => {
  onlyFitPhones();
  test.skip(!process.env.FIT_AUDIT, 'audit run only (FIT_AUDIT=1)');
});
test.use({ reducedMotion: 'reduce' });

test.describe('fresh phone', () => {
  test.use({ intake: 'fresh' });
  test('onboarding', async ({ page }) => {
    await S.onboarding(page, audit);
  });
});

test('Today', async ({ page }) => {
  await S.today(page, audit);
});

test('workout', async ({ page }) => {
  await S.workout(page, audit);
});

test.describe('workout confirmations', () => {
  test.use({ finishAsk: 'ask' });
  test('workout sheets', async ({ page }) => {
    await S.workoutSheets(page, audit);
  });
});

test('finish', async ({ page }) => {
  await S.finish(page, audit);
});

test('Today on a rest day', async ({ page }) => {
  await S.restDay(page, audit);
});

test('quick', async ({ page }) => {
  await S.quick(page, audit);
});

test('quick deck second pass', async ({ page }) => {
  await S.deckAgain(page, audit);
});

test('quick builder', async ({ page }) => {
  await S.builder(page, audit);
});

test('plans', async ({ page }) => {
  await S.plans(page, audit);
});

test('run', async ({ page, context }) => {
  await S.run(page, context, audit);
});

test('run summary', async ({ page }) => {
  await S.runSummary(page, audit);
});

test('history', async ({ page }) => {
  await S.history(page, audit);
});

test('you', async ({ page }) => {
  await S.you(page, audit);
});

test('gyms', async ({ page }) => {
  await S.gyms(page, audit);
});

test('errors', async ({ page }) => {
  await S.errors(page, audit);
});

