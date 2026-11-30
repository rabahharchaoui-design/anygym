import { expect, test } from './fixtures';

test('open badges under You, see progress and tier ladder', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await expect(page.getByTestId('badges-grid')).toBeVisible();
  await expect(page.getByTestId('badge-workouts-t1')).toContainText('0 of 10 workouts');
  await page.getByTestId('badge-workouts-t1').click();
  await expect(page.getByRole('dialog', { name: 'Badge tiers' })).toContainText('Workouts 50 workouts');
  await expect(page.getByTestId('badges-grid')).not.toContainText('Hotel hero');
});

test('saved badges and counted workouts appear with the next tier progress', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('anygym');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['sessions', 'sets', 'badges'], 'readwrite');
      const now = Date.now();
      for (let i = 0; i < 37; i++) {
        const id = `badge-test-${i}`;
        tx.objectStore('sessions').put({ id, gymId: 'gym', startedAt: now - 100000 - i * 1000, endedAt: now - 50000, imported: false, exerciseIds: ['barbell-back-squat'] });
        tx.objectStore('sets').put({ id: `${id}-set`, sessionId: id, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 1, load: { kind: 'barbell', unit: 'lb', total: 45, barWeight: 45, perSide: [] } });
      }
      tx.objectStore('badges').put({ id: 'workouts-t1', earnedAt: now - 50000, sessionId: 'badge-test-0' });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  const badge = page.getByTestId('badge-workouts-t1');
  await expect(badge).toContainText('Earned');
  await expect(badge).toContainText('37 of 50 workouts');
  await badge.click();
  await expect(page.getByRole('dialog', { name: 'Badge tiers' })).toContainText('37 of 50 workouts');
});
