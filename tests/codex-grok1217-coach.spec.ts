import { expect, test } from './fixtures';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';

test.describe('bodyweight coach notes', () => {
  test('Quick Push starts with a note that fits Pushups', async ({ page }) => {
    await pastIntake(page, []);
    await page.getByTestId('build-card').tap();
    await waitForTargets(page);
    await pickTarget(page, 'push');
    await expect(card(page)).toHaveAttribute('data-exercise', 'Pushups');
    await expect(page.getByTestId('deck-why')).toHaveAttribute('data-fact', 'first-plain');
    await expect(page.getByTestId('deck-why')).not.toContainText('most weight');
  });
});

test.describe('bodyweight favorites', () => {
  test.use({ intake: 'fresh' });
  test('the favorites info sheet does not claim an external weight', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('intake')).toBeVisible();
    await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'exercises', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '1_2y', place: 'none', equipment: [] } })));
    await page.reload();
    await expect(page.getByTestId('ex-deck')).toBeVisible();
    await page.getByTestId('deck-info').tap();
    await expect(page.getByTestId('fact-more')).toBeVisible();
    await expect(page.getByTestId('fact-more')).not.toContainText(/\bweight\b|knees barely move/i);
  });
});
