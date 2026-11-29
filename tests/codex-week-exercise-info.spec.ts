import { test, expect } from './fixtures';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

test('exercise info opens a demo and keeps cues when a demo is hidden @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { sessions: [{ id: 'week-info', gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: ['barbell-back-squat', 'deadlift'] }] });

  await page.goto('./#/workout/week-info/barbell-back-squat');
  const squat = page.getByTestId('exercise-barbell-back-squat');
  await expect(squat).toBeVisible();
  await squat.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
  const info = page.getByTestId('exercise-info');
  await expect(info.getByTestId('info-frames').locator('figure')).toHaveCount(2);
  await info.getByRole('button', { name: 'Show Barbell Back Squat full screen' }).first().tap();
  const viewer = page.getByTestId('demo-viewer');
  await expect(viewer).toBeVisible();
  await viewer.getByRole('button', { name: 'Close' }).tap();
  await expect(viewer).toHaveCount(0);
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(info).toHaveCount(0);

  // The reviewed deadlift has a sure catalog match and cues but its photos are hidden.
  await page.goto('./#/workout/week-info/deadlift');
  const deadlift = page.getByTestId('exercise-deadlift');
  await expect(deadlift).toBeVisible();
  await deadlift.getByRole('button', { name: /^How to do / }).tap();
  await expect(info.getByTestId('demo-soon')).toHaveText('Demo coming soon');
  await expect(info.getByTestId('info-frames')).toHaveCount(0);
  await expect(info.getByTestId('info-cues').locator('li').first()).toBeVisible();
  await expect(info.getByTestId('info-muscles')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(deadlift).toBeVisible();
  expect(errors).toEqual([]);
});
