// PLAN FIT2: the Run tab: start, the goal sheets, the first run explainer, the countdown, the live run,
// pause, the end confirmation (an assistive activation of hold to End), the settings, the summary.
// The run helper sets the phone's safe areas (openRun), so these are read with them.
import { expect, type BrowserContext, type Page } from '../../fixtures';
import { firstFix, live, move, openRun, runRow, wake } from '../run';
import { dbPut } from '../../workout-helpers';
import { closeSheet } from './today';
import type { Step } from './types';

export async function run(page: Page, context: BrowserContext, step: Step) {
  await openRun(page, context, { pocket: true });
  await step(page, 'Run start', 'MUST FIT', 'one decision: the run type, then Start', { primary: page.getByTestId('run-start') });
  await page.getByTestId('run-type-distance').tap();
  await expect(page.getByTestId('goal-sheet-distance')).toBeVisible();
  await step(page, 'Run goal sheet (distance)', 'MUST FIT', 'one decision: the distance');
  await page.getByTestId('distance-custom').tap();
  await expect(page.getByTestId('distance-wheel')).toBeVisible();
  await step(page, 'Run goal sheet (custom distance)', 'MUST FIT', 'one decision: the distance on a wheel', { primary: page.getByTestId('goal-done') });
  await page.getByTestId('goal-done').tap();
  await expect(page.getByTestId('goal-sheet-distance')).toBeHidden();
  await page.getByTestId('run-type-time').tap();
  await expect(page.getByTestId('goal-sheet-time')).toBeVisible();
  await page.getByTestId('time-custom').tap();
  await step(page, 'Run goal sheet (custom time)', 'MUST FIT', 'one decision: the time on a wheel', { primary: page.getByTestId('goal-done') });
  await page.getByTestId('goal-done').tap();
  await expect(page.getByTestId('goal-sheet-time')).toBeHidden();
  await page.getByTestId('run-type-intervals').tap();
  await expect(page.getByTestId('goal-sheet-intervals')).toBeVisible();
  await step(page, 'Run goal sheet (intervals)', 'MUST FIT', 'one decision: the interval set');
  await page.getByTestId('interval-beginner').tap();
  await expect(page.getByTestId('goal-sheet-intervals')).toBeHidden();
  await page.getByTestId('run-settings').tap();
  await expect(page.getByTestId('run-settings-sheet')).toBeVisible();
  await step(page, 'Run settings sheet', 'MUST FIT', 'a short form: auto pause and the voice, one Done', { primary: page.getByTestId('run-settings-done') });
  await closeSheet(page);
  await page.getByTestId('run-type-free').tap();
  await page.getByTestId('run-start').tap();
  await expect(page.getByTestId('pocket-sheet')).toBeVisible();
  await step(page, 'Before your first run sheet', 'MUST FIT', 'a one time explainer with one Got it', { primary: page.getByTestId('pocket-go') });
  await page.getByTestId('pocket-go').tap();
  await expect(page.getByTestId('run-countdown')).toBeVisible();
  await step(page, 'Run countdown', 'MUST FIT', 'a full screen 3 2 1');
  await page.clock.runFor(3500);
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await firstFix(page, context);
  await move({ page, context, north: 0 }, 12, 5);
  await wake(page);
  await step(page, 'Live run', 'MUST FIT', 'a glance: the numbers and Pause, hold to End', { primary: page.getByTestId('live-pause') });
  await page.getByTestId('live-pause').tap();
  await expect(page.getByTestId('live-resume')).toBeVisible();
  await step(page, 'Run paused', 'MUST FIT', 'a glance and one decision: Resume or End', { primary: page.getByTestId('live-resume') });
  await page.getByTestId('live-end').dispatchEvent('click', { detail: 0 });
  await expect(page.getByTestId('hold-confirm')).toBeVisible();
  await step(page, 'End run confirm', 'MUST FIT', 'a confirmation: End or Cancel', { primary: page.getByTestId('hold-confirm-yes') });
}

export async function runSummary(page: Page, step: Step) {
  await page.goto('./');
  // A 5.2 km run, its first 12 s waiting for GPS (the one line note) and a new badge (5K) on its summary.
  await dbPut(page, { runs: [{ ...runRow('fit-run', 5200, Date.now() - 3_600_000), heldSec: 12, autoPauses: [] }] });
  await page.goto('./?dev#/dev/run-summary/fit-run');
  await expect(page.getByTestId('run-summary')).toBeVisible();
  await expect(page.getByTestId('celebrate-big')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByTestId('run-note')).toBeVisible();
  await expect(page.getByTestId('summary-badges')).toBeVisible({ timeout: 15_000 });
  // The owner, Dec 20: it stays as it is and may scroll; the route, the stats, the first record and Done on the first screen.
  await step(page, 'Run summary', 'MAY SCROLL', 'the owner\'s decision of Dec 20: kept as it is (more records, the note, new badges, splits and Export GPX below); the route, the stats, the first record and Done on the first screen', {
    primary: page.getByTestId('summary-done'),
    first: [page.getByTestId('summary-map'), page.getByTestId('summary-stats'), page.getByTestId('summary-win'), page.getByTestId('summary-done')],
  });
}
