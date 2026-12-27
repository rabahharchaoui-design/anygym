import { expect, test } from './fixtures';
import { openInfo } from './helpers/demo';
import { demosKept, offlineReady } from './helpers/offline';
import { pickExercises } from './workout-helpers';

// SPEC 0.4 and 4.4: after the first load, even an unvisited Quick exercise has its form photos offline.
test('first offline Quick workout shows both frames of an unvisited demo @matrix', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await offlineReady(page);
  // Nothing was opened: the app saves the gym's demos by itself while Today is on screen.
  await demosKept(page, ['Barbell_Squat']);
  await context.setOffline(true);
  try {
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
    const info = await openInfo(page, 'Barbell Back Squat');
    // audit-audit-theme-offline-and-updates-20261130.md finding 1.
    const frames = info.getByTestId('info-frames').locator('img');
    await expect(frames).toHaveCount(2);
    await expect.poll(() => frames.evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});
