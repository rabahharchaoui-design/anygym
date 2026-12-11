import { test, expect } from './fixtures';
import { dbAll, dbPut } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });

// audit-audit-commits-20261130-9.md finding 1; SPEC 17.1–17.2 and 21.1:
// a failed badge write must not hide the saved workout's sets and totals, and can be retried.
// Fixed in fix-bugs-1211b (db/finishEarned.ts: a failed badge write no longer fails the Finish screen read).
test('Finish shows saved stats when badge storage is full and awards the badge on a later visit @matrix', async ({ page }) => {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const start = Date.now() - 86_400_000;
  await dbPut(page, {
    sessions: [{ id: 'tfa-badge', gymId: gym.id, startedAt: start, endedAt: start + 2_880_000, imported: false, exerciseIds: ['barbell-back-squat'] }],
    sets: [{ id: 'tfa-set', sessionId: 'tfa-badge', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } }],
  });
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.add;
    const state = window as unknown as { badgeWriteAttempts: number; failBadgeWrites: boolean };
    state.badgeWriteAttempts = 0;
    state.failBadgeWrites = true;
    IDBObjectStore.prototype.add = function (...args: Parameters<IDBObjectStore['add']>) {
      if (this.name === 'badges' && state.failBadgeWrites) {
        state.badgeWriteAttempts++;
        throw new DOMException('Synthetic badge quota failure', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await page.goto('./#/workout/tfa-badge/done');
  await expect.poll(() => page.evaluate(() => (window as unknown as { badgeWriteAttempts: number }).badgeWriteAttempts)).toBeGreaterThan(0);
  await expect(page.getByTestId('finish-title')).toHaveText('Workout saved');
  await expect(page.getByTestId('finish-sets')).toHaveText('1');
  await expect(page.getByTestId('finish-total')).toHaveText('675 lb');
  await expect(page.getByTestId('finish-exercise')).toHaveCount(1);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  expect(await dbAll(page, 'badges')).toEqual([]);

  await page.evaluate(() => { (window as unknown as { failBadgeWrites: boolean }).failBadgeWrites = false; });
  await page.reload();
  await expect(page.getByTestId('finish-sets')).toHaveText('1');
  await expect.poll(() => dbAll<{ id: string; sessionId: string }>(page, 'badges'))
    .toContainEqual(expect.objectContaining({ id: 'first-workout', sessionId: 'tfa-badge' }));
});
