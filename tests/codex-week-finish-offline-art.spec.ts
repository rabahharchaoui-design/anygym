import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block', reducedMotion: 'reduce' });

async function seed(page: Page) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const now = Date.now();
  await dbPut(page, {
    gyms: [{ ...gym, id: 'week-osaka', isActive: false, city: 'Osaka' }],
    sessions: [
      { id: 'week-preload', gymId: gym.id, startedAt: now - 200000, endedAt: now - 100000, imported: false, exerciseIds: [] },
      { id: 'week-awards', gymId: 'week-osaka', startedAt: now - 90000, endedAt: now - 1000, imported: false, exerciseIds: ['barbell-back-squat'] },
    ],
    sets: Array.from({ length: 3 }, (_, i) => ({ id: `week-set-${i}`, sessionId: 'week-awards', exerciseId: 'barbell-back-squat', order: i, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } })),
  });
}

test('finish shows earned artwork online @matrix', async ({ page }) => {
  await seed(page);
  await page.goto('./#/workout/week-awards/done');
  await expect(page.getByTestId('finish-badge').first().locator('[data-state="art"] img')).toBeVisible();
  await expect(page.getByTestId('finish-stamp').locator('img')).toBeVisible();
  await expect(page.getByTestId('finish-stamp-city')).toHaveText('OSAKA');
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page).toHaveURL(/#\/$/);
});

test('finish uses words for uncached awards offline and Done still works @matrix', async ({ page, context }) => {
  await seed(page);
  // Load the lazy finish screen while online without requesting any award pictures.
  await page.goto('./#/workout/week-preload/done');
  await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
  await page.goto('./#/');
  await context.setOffline(true);
  await page.goto('./#/workout/week-awards/done');
  const badge = page.getByTestId('finish-badge').first();
  await expect(badge.locator('[data-state="words"]')).toBeVisible();
  await expect(badge.locator('img')).toHaveCount(0);
  const stamp = page.getByTestId('finish-stamp');
  await expect(stamp).toContainText('First workout in Osaka');
  await expect(stamp.locator('img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page).toHaveURL(/#\/$/);
});
