// PLAN FIT2: Today (new user, mid plan, rest day) and its sheets, and the Plan tab.
import { expect, type Page } from '../../fixtures';
import { finishPlanDay } from '../finishPlanDay';
import { dbAll, dbPut, usePlan } from '../../workout-helpers';
import type { Step } from './types';

const TODAY = 'the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows)';
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const dialog = (page: Page) => page.getByRole('dialog');

/** Closes the open sheet with Escape and waits until no sheet is left. */
export async function closeSheet(page: Page) {
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
}

export async function today(page: Page, step: Step) {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'See plans' })).toBeVisible();
  await step(page, 'Today (new user)', 'MAY SCROLL', TODAY, { primary: page.getByRole('button', { name: 'See plans' }) });
  // Mid plan: Day 1 finished (two lifts logged), back on Today for Day 2.
  await finishPlanDay(page, false);
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const card = page.getByRole('region', { name: "Today's plan day" });
  await step(page, 'Today (mid plan)', 'MAY SCROLL', TODAY, { primary: card.getByRole('button', { name: 'Start', exact: true }) });
  await page.getByTestId('day-card-time').tap();
  await expect(dialog(page)).toBeVisible();
  await step(page, 'Time budget sheet (Today)', 'MUST FIT', 'one decision: how much time today');
  await closeSheet(page);
  await page.getByRole('button', { name: 'Change day', exact: true }).tap();
  await expect(dialog(page)).toBeVisible();
  await step(page, 'Change day sheet', 'MUST FIT', 'one decision: which plan day (five days)');
  await closeSheet(page);
  const preview = page.getByTestId('day-preview');
  if (await preview.isVisible().catch(() => false)) {
    await preview.tap();
    await expect(page).toHaveURL(/quick\?preview=1/);
    await expect(page.getByTestId('deck-card')).toBeVisible();
    await step(page, 'Day preview (deck)', 'MAY SCROLL', 'the plan day as Quick\'s deck, the review list under it by design (PLAN Q5); the card and Start on the first screen', { primary: page.getByTestId('quick-start') });
    await page.goto('./');
    await expect(card).toBeVisible();
  }
  // A workout in progress: Today with the resume card and the resume bar.
  await card.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.getByRole('button', { name: 'Minimize workout' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await step(page, 'Today (workout in progress)', 'MAY SCROLL', TODAY);
}

export async function restDay(page: Page, step: Step) {
  await usePlan(page);
  // Four weekdays that are not today, the first the day after tomorrow: today is a rest day.
  const [profile] = await dbAll<{ intake?: Record<string, unknown> }>(page, 'profile');
  const at = (new Date().getDay() + 6) % 7;
  const days = [2, 3, 4, 5].map((n) => WEEK[(at + n) % 7]!);
  await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, ...profile, intake: { ...(profile?.intake ?? {}), days: 4, weekdays: WEEK.filter((d) => days.includes(d)), scheduleStyle: 'fixed' } }] });
  await page.reload();
  const rest = page.getByTestId('day-rest');
  if (!(await rest.isVisible({ timeout: 8000 }).catch(() => false))) return;
  await step(page, 'Today (rest day)', 'MAY SCROLL', TODAY, { primary: page.getByRole('button', { name: 'Train today anyway', exact: true }) });
}

export async function plans(page: Page, step: Step) {
  await page.goto('./#/plans');
  await expect(page.getByTestId('plan-five-day-split')).toBeAttached();
  await step(page, 'Plan tab', 'MAY SCROLL', 'every plan and place: a catalog');
  await page.getByTestId('place-home').tap();
  await expect(page).toHaveURL(/plans\/place\//);
  await step(page, 'Plans for a place', 'MAY SCROLL', 'the plans of one place: a catalog');
  await page.goto('./#/plans/five-day-split');
  const use = page.getByRole('button', { name: 'Use this plan' });
  await expect(use).toBeVisible();
  await step(page, 'Plan viewer', 'MAY SCROLL', 'every day and exercise of a plan: a reference; Use this plan is pinned', { primary: use });
  await use.tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  await page.goto('./#/plans/five-day-split');
  await expect(page.getByTestId('plan-week').or(page.getByTestId('plan-summary')).first()).toBeVisible();
  await step(page, 'Plan viewer (active plan)', 'MAY SCROLL', 'the active plan\'s days and coach tips: a reference');
}
