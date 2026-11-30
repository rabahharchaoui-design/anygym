import { test, expect } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

// SPEC 0 and 9.3: an imported uncertain set must not look confirmed in History.
// audit-audit-screen-history-20261129.md finding 1.
test('History marks an imported uncertain warm-up while leaving a confirmed warm-up unmarked @matrix', async ({ page }) => {
  test.fail(true, 'audit-audit-screen-history-20261129.md finding 1: uncertain warm-up is not marked');
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string }>(page, 'gyms'))[0]!;
  await dbPut(page, {
    sessions: [{ id: 'tfa-warm', gymId: gym.id, startedAt: 1, importSeq: 1, imported: true, exerciseIds: ['barbell-back-squat'] }],
    sets: [
      { id: 'tfa-uncertain', sessionId: 'tfa-warm', exerciseId: 'barbell-back-squat', order: 0, kind: 'warmup', reps: 8, uncertain: true },
      { id: 'tfa-confirmed', sessionId: 'tfa-warm', exerciseId: 'barbell-back-squat', order: 1, kind: 'warmup', reps: 5, uncertain: false },
    ],
  });
  await page.goto('./#/history/tfa-warm');
  const sets = page.getByTestId('history-set');
  await expect(sets).toHaveCount(2);
  await expect(sets.first()).toContainText('Warm up');
  await expect(sets.nth(1)).toContainText('Warm up');
  await expect(sets.nth(1).getByText('Not sure')).toHaveCount(0);
  await expect(sets.first().getByText('Not sure')).toBeVisible();
});

// SPEC 9.3: preserve file order when showing imported workouts, including subsequent imports.
// audit-audit-screen-history-20261129.md finding 2.
test('History displays imported workouts in file order across imports @matrix', async ({ page }) => {
  test.fail(true, 'audit-audit-screen-history-20261129.md finding 2: imported workouts display in reverse order');
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string }>(page, 'gyms'))[0]!;
  const session = (n: number) => ({ id: `tfa-import-${n}`, gymId: gym.id, startedAt: n, importSeq: n, imported: true, importHash: `file-${n <= 3 ? 'one' : 'two'}-${n}`, exerciseIds: ['barbell-back-squat'] });
  const set = (n: number) => ({ id: `tfa-set-${n}`, sessionId: `tfa-import-${n}`, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', reps: n, uncertain: false });
  await dbPut(page, { sessions: [1, 2, 3].map(session), sets: [1, 2, 3].map(set) });
  await dbPut(page, { sessions: [4, 5].map(session), sets: [4, 5].map(set) });
  await page.goto('./#/history');
  const rows = page.getByRole('region', { name: 'Imported workouts' }).getByTestId('history-row');
  await expect(rows).toHaveCount(5);
  await expect(rows).toContainText(['Workout 1 of 5', 'Workout 2 of 5', 'Workout 3 of 5', 'Workout 4 of 5', 'Workout 5 of 5']);
});
