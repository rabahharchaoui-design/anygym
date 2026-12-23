// TF1 decision 10 (the owner, Dec 20): finishing Day 5 of a fixed plan first does not wrap the week.
// Today keeps Week 1, ticks Day 5 and offers Day 1 next; the week moves on only when every day is done.
import { expect, test, type Page } from './fixtures';
import type { PlanState } from '../src/db/types';
import { seedWorkingSets, workingSetsOfActive } from './helpers/planSeed';
import { dbAll, watchErrors } from './workout-helpers';

const plan = async (page: Page) => (await dbAll<PlanState>(page, 'planState'))[0]!;

/** Change day → Day n → Start, every working set of the day in, Finish, Done: back on Today. */
async function doDay(page: Page, n: number) {
  await page.getByRole('button', { name: 'Change day' }).tap();
  await page.getByRole('dialog', { name: 'Change day' }).getByRole('button', { name: new RegExp(`Day ${n} ·`) }).tap();
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  const { planned } = await workingSetsOfActive(page);
  await seedWorkingSets(page, planned);
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page).toHaveURL(/\/done$/);
  await expect(page.getByTestId('finish-next')).toBeVisible();
}

test('Day 5 of the Six Week Volume Builder done first: Today stays on Week 1 with Day 1 next, Day 5 ticked', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('./#/plans/six-week-volume');
  await page.getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page.getByTestId('week-label')).toHaveText('Week 1 of 6');

  await doDay(page, 5);
  await expect(page.getByTestId('finish-next')).toHaveText(/^Next up: Day 1 ·/);
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('week-label')).toHaveText('Week 1 of 6');
  await expect(page.getByTestId('day-card-title')).toHaveText(/^Next up: Day 1 ·/);
  await expect(page.getByTestId('week-day-5')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('week-day-1')).toHaveAttribute('data-state', 'next');
  for (const n of [2, 3, 4]) await expect(page.getByTestId(`week-day-${n}`)).toHaveAttribute('data-state', 'todo');
  expect(await plan(page)).toMatchObject({ weekIndex: 0, nextDayIndex: 0, doneDays: [4] });

  // Day 1 next: still Week 1, Day 2 up, Days 1 and 5 ticked.
  await doDay(page, 1);
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page.getByTestId('week-label')).toHaveText('Week 1 of 6');
  await expect(page.getByTestId('day-card-title')).toHaveText(/^Next up: Day 2 ·/);
  await expect(page.getByTestId('week-day-1')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('week-day-5')).toHaveAttribute('data-state', 'done');
  expect(await plan(page)).toMatchObject({ weekIndex: 0, nextDayIndex: 1, doneDays: [0, 4] });
  expect(errors).toEqual([]);
});
