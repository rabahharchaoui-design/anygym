import { test, expect } from './fixtures';
import { dbAll } from './workout-helpers';

test.use({ intake: 'fresh', viewport: { width: 393, height: 852 } });

// SPEC 14: a selected go-easy-on answer is stored and used for the plan.
// audit-audit-screen-intake-20261129.md, finding 1.
test('Skip the rest preserves the selected knee restriction in the profile @matrix', async ({ page }) => {
  await page.goto('./#/welcome');
  // Let the initial draft write finish before replacing it with the test draft.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('anygym.intakeDraft'))).not.toBeNull();
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'easyOn', answers: { goal: 'muscle', experience: '3y', days: 3, minutes: 45, place: 'full', units: { weight: 'lb', distance: 'mi', measure: 'in' } },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'easyOn');
  await page.getByTestId('q-easyOn-knees').tap();
  await page.getByTestId('skip-rest').tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await expect.poll(async () => (await dbAll<{ intake?: { easyOn?: string[] } }>(page, 'profile'))[0]?.intake?.easyOn).toEqual(['knees']);
});

