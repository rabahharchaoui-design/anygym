import { expect, test } from './fixtures';
import { openInfo } from './helpers/demo';
import { pickExercises } from './workout-helpers';

// SPEC 0.4 and 4.4: after the first load, even an unvisited Quick exercise has its form photos offline.
test('first offline Quick workout shows both frames of an unvisited demo @matrix', async ({ page, context }) => {
  await page.goto('./');
  await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  try {
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
    const info = await openInfo(page, 'Barbell Back Squat');
    // audit-audit-theme-offline-and-updates-20261130.md finding 1.
    test.fail(true, 'First-load offline download omits unvisited exercise photos');
    const frames = info.getByTestId('info-frames').locator('img');
    await expect(frames).toHaveCount(2);
    await expect.poll(() => frames.evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});
