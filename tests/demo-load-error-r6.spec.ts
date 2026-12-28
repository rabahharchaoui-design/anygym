import { allowConsoleErrors, expect, test } from './fixtures';
import { pickExercises } from './workout-helpers';
import { openInfo } from './helpers/demo';
import { onMobileData } from './helpers/offline';

// PLAN R6 (5): Wi-Fi with no internet. The phone says online, so the demo asks the network, and every
// photo fails. Instead of a broken picture the demo reads as offline: the compact header with no
// picture, and exercise info says why ("Photos show when you are back online").
test.use({ serviceWorkers: 'block' });

test('photos that fail to load while online: no broken picture, the honest offline note', async ({ page }) => {
  // The failed photo loads are provoked on purpose; nothing else may log.
  allowConsoleErrors(/\/ex\/Barbell_Squat\/\d\.(webp|jpg)/);
  await onMobileData(page); // only the demo on screen asks: the gym's other demos are not fetched ahead
  await page.route(/\/ex\/.*\.(webp|jpg)(\?|$)/, (route) => route.abort('internetdisconnected'));
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
  const view = page.getByTestId('exercise-barbell-back-squat');
  await expect(view.getByTestId('ex-head')).toBeVisible();
  // Once the load fails no picture is left to show broken.
  await expect(view.locator('img, picture')).toHaveCount(0);
  // Exercise info (PLAN M17) says why there is no picture, as it does offline.
  const info = await openInfo(page, 'Barbell Back Squat');
  await expect(info.getByTestId('demo-soon')).toHaveText('Photos show when you are back online');
  await expect(info.locator('img')).toHaveCount(0);
});
