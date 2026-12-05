import { test, expect } from './fixtures';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

test('Quick History titles follow logged work and fall back for warm-ups @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const now = Date.now();
  const load = { kind: 'barbell', unit: 'lb', total: 95, barWeight: 45, perSide: [25] };
  const sets = [
    ...Array.from({ length: 3 }, (_, i) => ({ id: `week-back-${i}`, sessionId: 'week-named', exerciseId: 'barbell-bent-over-row', order: i, kind: 'work', uncertain: false, reps: 10, load })),
    ...Array.from({ length: 3 }, (_, i) => ({ id: `week-shoulder-${i}`, sessionId: 'week-named', exerciseId: 'dumbbell-lateral-raise', order: i + 3, kind: 'work', uncertain: false, reps: 10, load })),
    { id: 'week-warm', sessionId: 'week-warm-only', exerciseId: 'barbell-back-squat', order: 0, kind: 'warmup', uncertain: false, reps: 10, load },
  ];
  await dbPut(page, {
    sessions: [
      { id: 'week-named', gymId: gym.id, startedAt: now - 86_400_000, endedAt: now - 86_400_000 + 2_400_000, imported: false, exerciseIds: ['barbell-bent-over-row', 'dumbbell-lateral-raise'] },
      { id: 'week-warm-only', gymId: gym.id, startedAt: now - 2 * 86_400_000, endedAt: now - 2 * 86_400_000 + 2_400_000, imported: false, exerciseIds: ['barbell-back-squat'] },
    ],
    sets,
  });
  await page.goto('./#/history');
  const rows = page.getByTestId('history-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Quick · Back + Shoulders');
  await expect(rows.nth(1)).toContainText('Quick workout');
  await rows.first().tap();
  await expect(page.getByRole('heading', { name: 'Quick · Back + Shoulders' })).toBeVisible();
  await expect(page.getByTestId('history-set')).toHaveCount(6);
  await page.getByRole('link', { name: 'Back to History' }).tap();
  await rows.nth(1).tap();
  await expect(page.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await expect(page.getByTestId('history-set')).toContainText(['Warm up']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
