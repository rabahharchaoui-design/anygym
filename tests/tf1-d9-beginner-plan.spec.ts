import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, navIdle, usePlan } from './workout-helpers';

// The owner's decision 9 (Dec 20): a brand new lifter is never offered the Classic 5 Day Split; they
// get a beginner plan (SPEC 7.3). An experienced lifter still sees it. A beginner who chose the split
// on the Plan tab keeps it: the offer changes, never a plan already chosen.
const US = { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' };
const answers = (experience: string) => ({
  goal: 'muscle', goals: ['muscle'], units: US, focusPicks: ['balance'], experience, days: 5, minutes: 75,
  place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
});
const step = (page: Page, name: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', name);

test.describe('first plan choice', () => {
  test.use({ intake: 'fresh' });

  async function toReveal(page: Page, experience: string) {
    await page.goto('./');
    await step(page, 'goal');
    await page.evaluate((a) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'reveal', answers: a })), answers(experience));
    await page.reload();
    await step(page, 'reveal');
    await navIdle(page);
  }

  test('brand new, 5 days at a full gym: the split is neither picked nor listed; the beginner plan is', async ({ page }) => {
    await toReveal(page, 'new');
    await expect(page.getByTestId('reveal-plan-name')).toBeVisible();
    await expect(page.getByTestId('reveal-plan-name')).not.toHaveText('Classic 5 Day Split');
    await expect(page.getByTestId('reveal-plan-five-day-split')).toHaveCount(0);
    await expect(page.getByTestId('reveal-plan-six-week-volume')).toHaveCount(0);
    await expect(page.getByTestId('reveal-plan-beginner-full-body-3-day')).toBeVisible();
    await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
    await expect(page).toHaveURL(/#\/$/);
    const [state] = await dbAll<{ planId: string }>(page, 'planState');
    expect(state?.planId).not.toBe('five-day-split');
  });

  test('3+ years, the same answers otherwise: the split is still the pick', async ({ page }) => {
    await toReveal(page, '3y');
    await expect(page.getByTestId('reveal-plan-name')).toHaveText('Classic 5 Day Split');
  });
});

test('a brand new lifter who chose the split on the Plan tab keeps it; a redo does not offer it but changes nothing until confirmed', async ({ page }) => {
  await usePlan(page);
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: 'five-day-split' }]);
  const before = (await dbAll(page, 'planState'))[0];
  await dbPut(page, { profile: [{ id: 'me', createdAt: 1, defaultUnit: 'lb', intake: answers('new'), intakeDoneAt: 1 }] });
  await page.goto('./#/welcome?redo=1&only=focus');
  await step(page, 'focus');
  await page.getByTestId('intake-cta').getByRole('button', { name: 'Continue', exact: true }).tap();
  await step(page, 'reveal');
  await navIdle(page);
  await expect(page.getByTestId('reveal-plan-name')).not.toHaveText('Classic 5 Day Split');
  await expect(page.getByTestId('reveal-plan-five-day-split')).toHaveCount(0);
  // Nothing confirmed: the split is still the plan in use, exactly as it was.
  expect((await dbAll(page, 'planState'))[0]).toEqual(before);
  await page.goto('./#/plans');
  await expect(page.getByTestId('plan-five-day-split')).toContainText('Your plan');
  expect((await dbAll(page, 'planState'))[0]).toEqual(before);
});
