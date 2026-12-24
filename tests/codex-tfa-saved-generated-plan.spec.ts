import { test, expect } from './fixtures';
import { dbAll, navIdle } from './workout-helpers';

test.use({ intake: 'fresh', viewport: { width: 393, height: 852 } });

// audit-audit-screen-plans-20261129.md finding 1: SPEC 7.3 and 14 give the person
// a generated plan; after saving it, they must be able to choose it again from Plans.
test('a saved generated plan remains selectable after choosing a curated plan @matrix', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'about', answers: {
      goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' },
      focus: ['balance'], experience: '3y', days: 4, minutes: 60, place: 'full', equipmentFor: 'full',
      style: 'mix', cardio: 'little',
    },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'about');
  await page.getByTestId('skip').tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await navIdle(page);
  await page.getByTestId('reveal-cta').locator('button[data-variant="primary"]').tap();
  await expect(page).toHaveURL(/#\/$/);
  const saved = await dbAll<{ id: string; source: string }>(page, 'plans');
  const generated = saved.find((plan) => plan.source === 'generated');
  expect(generated, 'intake saved a generated plan').toBeDefined();
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: generated!.id }]);
  await page.getByTestId('tour-skip').tap();
  await page.getByTestId('tab-plan').tap();
  await expect(page.getByTestId(`plan-${generated!.id}`)).toBeVisible();
  await page.getByTestId('plan-five-day-split').tap();
  await page.getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: 'five-day-split' }]);
  expect(await dbAll(page, 'plans')).toContainEqual(expect.objectContaining({ id: generated!.id, source: 'generated' }));
  await page.getByTestId('tab-plan').tap();
  const savedPlan = page.getByTestId(`plan-${generated!.id}`);
  await expect(savedPlan, 'the saved generated plan remains in the Plan list').toBeVisible();
  // Decision 8: listed once, not marked as the plan in use, and nothing was copied or deleted.
  await expect(savedPlan).toHaveCount(1);
  await expect(savedPlan).not.toContainText('Your plan');
  expect((await dbAll<{ source: string }>(page, 'plans')).filter((p) => p.source === 'generated')).toHaveLength(1);
  await savedPlan.tap();
  await page.getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: generated!.id }]);
});
