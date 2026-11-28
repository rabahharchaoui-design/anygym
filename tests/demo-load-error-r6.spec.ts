import { allowConsoleErrors, expect, test } from './fixtures';
import { pickExercises } from './workout-helpers';

// PLAN R6 (5): Wi-Fi with no internet. The phone says online, so the demo asks the network, and every
// photo fails. Instead of a broken picture the demo reads as offline: the compact header with no
// picture, and the form sheet says why ("Photos show when you are back online").
test.use({ serviceWorkers: 'block' });

test('photos that fail to load while online: no broken picture, the honest offline note', async ({ page }) => {
  // The failed photo loads are provoked on purpose; nothing else may log.
  allowConsoleErrors(/\/ex\/Barbell_Squat\/\d\.(webp|jpg)/);
  await page.route(/\/ex\/.*\.(webp|jpg)(\?|$)/, (route) => route.abort('internetdisconnected'));
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
  const view = page.getByTestId('exercise-barbell-back-squat');
  await expect(view.getByTestId('ex-head')).toBeVisible();
  // Once the load fails no picture is left to show broken.
  await expect(view.locator('img, picture')).toHaveCount(0);
  await view.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
  const sheet = page.getByRole('dialog', { name: 'How to do Barbell Back Squat' });
  await expect(sheet.getByTestId('demo-soon')).toHaveText('Photos show when you are back online');
  await expect(sheet.locator('img')).toHaveCount(0);
});
