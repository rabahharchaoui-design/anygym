import { test, expect } from './fixtures';
import { dbAll, dbPut, navIdle } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';

test.use({ intake: 'fresh' });

// Decision 8, round 2 (tester, Dec 24): each saved plan row says its length and the day it was made in
// its second line (nothing for a row with no date), and the line fits at the largest text.
test('saved plan rows say their length and the day they were made, and fit at the largest text', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'reveal', answers: {
      goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' },
      focusPicks: ['balance'], experience: '3y', days: 4, minutes: 60, place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
    },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await navIdle(page);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  const [mine] = await dbAll<{ id: string; createdAt: number; definition: Record<string, unknown> }>(page, 'plans');
  // An older saved plan with no date, the same definition under its own id.
  const old = { ...mine!, id: 'mine-older', definition: { ...mine!.definition, id: 'mine-older' } } as Record<string, unknown>;
  delete old.createdAt;
  await dbPut(page, { plans: [old] });
  await page.reload();
  await page.getByTestId('tour-skip').tap();
  await page.getByTestId('tab-plan').tap();
  const today = await page.evaluate(() => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  const newer = page.getByTestId(`plan-${mine!.id}`);
  await expect(newer.getByTestId('plan-meta')).toHaveText(new RegExp(`^4 days · Full gym · About \\d+ min · Made ${today}$`));
  await expect(newer).toContainText('Your plan');
  await expect(page.getByTestId('plan-mine-older').getByTestId('plan-meta')).toHaveText(/^4 days · Full gym · About \d+ min$/);
  await largestTextExact(page);
  const overflow = await page.locator('[data-testid^="plan-mine"]').evaluateAll((rows) => rows.flatMap((row) => {
    const r = row.getBoundingClientRect();
    const meta = row.querySelector<HTMLElement>('[data-testid="plan-meta"]')!;
    return r.right > window.innerWidth + 0.5 || r.left < -0.5 || meta.scrollWidth > meta.clientWidth + 0.5 ? [row.getAttribute('data-testid')] : [];
  }));
  expect(overflow).toEqual([]);
});
