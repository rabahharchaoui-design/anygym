// PLAN FIT2: History: empty, the list with the calendar, a workout, a run, the run records, and one
// exercise's History and records.
import { expect, type Page } from '../../fixtures';
import { seedHistory } from '../history-fixture';
import { runRow } from '../run';
import { stubTiles } from '../tiles';
import { dbPut } from '../../workout-helpers';
import type { Step } from './types';

export async function history(page: Page, step: Step) {
  await stubTiles(page);
  await page.goto('./#/history');
  await expect(page.getByText('No workouts yet')).toBeVisible();
  await step(page, 'History (empty)', 'MUST FIT', 'an empty state with one action', { primary: page.getByRole('button', { name: 'Start workout' }) });
  await page.goto('./');
  await seedHistory(page, { weeks: 20 });
  const base = Date.now() - 3 * 86_400_000;
  await dbPut(page, { runs: [runRow('fit-run-1', 3200, base), runRow('fit-run-2', 5100, base - 5 * 86_400_000)] });
  await page.goto('./#/history');
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await step(page, 'History list and calendar', 'MAY SCROLL', 'every finished workout and run: a long list');
  await page.getByTestId('history-row').first().tap();
  await expect(page.getByTestId('history-meta')).toBeVisible();
  await step(page, 'History workout detail', 'MAY SCROLL', 'every set of one workout: a list');
  const lift = page.getByTestId('history-lift-link').first();
  if (await lift.isVisible().catch(() => false)) {
    await lift.tap();
    await expect(page).toHaveURL(/history\/exercise\//);
    await step(page, 'History and records (one exercise)', 'MAY SCROLL', 'one lift\'s records, charts and every session: a reference');
  }
  await page.goto('./#/history/run/fit-run-1');
  await expect(page.getByRole('main')).toBeVisible();
  await step(page, 'History run detail', 'MAY SCROLL', 'one run\'s route, splits and records: a reference');
  await page.goto('./#/history/runs');
  await expect(page.getByTestId('run-records')).toBeVisible();
  await step(page, 'Run records', 'MAY SCROLL', 'every run record and the heatmap: a reference');
}
