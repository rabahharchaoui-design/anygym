import { test, expect, type Page } from './fixtures';
import { dbAll, navIdle } from './workout-helpers';

// Follow up to decision 9 (seen Dec 26): a brand new lifter is offered a plan for the place, days and time they said.
test.use({ intake: 'fresh' });

async function reveal(page: Page, over: Record<string, unknown>) {
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate((o) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'reveal', answers: { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, focusPicks: ['balance'], experience: 'new', days: 3, style: 'mix', cardio: 'little', ...o },
  })), over);
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await navIdle(page);
}

test('a full gym, 3 days, 60 min: a plan built for it, with no hotel or no equipment plan offered', async ({ page }) => {
  await reveal(page, { place: 'full', equipmentFor: 'full', minutes: 60 });
  await expect(page.getByRole('heading', { name: 'Your plan', level: 1 })).toBeVisible();
  await expect(page.getByTestId('reveal-reason')).toContainText('3 days');
  await expect(page.getByTestId('reveal-reason')).toContainText('full gym');
  await expect(page.getByTestId('reveal-plan-beginner-full-body-3-day')).toBeVisible();
  await expect(page.getByTestId('reveal-plan-hotel-gym-3-day')).toHaveCount(0);
  await expect(page.getByTestId('reveal-plan-no-equipment-3-day')).toHaveCount(0);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect((await dbAll<{ planId: string }>(page, 'planState'))[0]!.planId).toMatch(/^mine-/);
});

test('a hotel gym, stay healthy, 30 min: built with the hotel’s gear, about 30 min', async ({ page }) => {
  await reveal(page, { goal: 'health', goals: ['health'], place: 'hotel', equipmentFor: 'hotel', minutes: 30 });
  await expect(page.getByTestId('reveal-reason')).toContainText('about 30 min, hotel friendly');
  await expect(page.getByTestId('reveal-plan-no-equipment-3-day')).toHaveCount(0);
  await expect(page.getByTestId('reveal-card')).not.toContainText('expects some experience');
});
