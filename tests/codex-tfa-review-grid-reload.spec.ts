import { test, expect } from './fixtures';
import { navIdle } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

// audit-audit-screen-review-20261207.md finding 2. SPEC 0 and 9.4 require
// honest review decisions; a Wrong mark must survive a reload before its save commits.
test('a grid Wrong mark survives reload during an uncommitted approval @matrix', async ({ page, context }) => {
  // Open bug Dec 10: fixed (useCandidateReview clears the marks only after the approval commits).
  await page.route('**/assets/candidate-precheck-*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'export default {checkCarefully: [], notes: {}};' }));
  await page.goto('./#/review/new');
  const grid = page.getByTestId('review-grid').last();
  await expect(grid.getByTestId('review-tile')).toHaveCount(9);
  await navIdle(page);
  const tile = grid.getByTestId('review-tile').first();
  const id = (await tile.getAttribute('data-candidate'))!;
  await tile.tap();
  await expect(tile).toHaveAttribute('data-mark', 'wrong');

  // A second page holds the write lock across the review page's reload.
  const holder = await context.newPage();
  await holder.goto('./');
  await holder.evaluate(() => {
    const w = window as unknown as { hold: { active: boolean; release: boolean } };
    w.hold = { active: false, release: false };
    const open = indexedDB.open('anygym');
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('candidateReviews', 'readwrite');
      const store = tx.objectStore('candidateReviews');
      const keepAlive = () => {
        const request = store.get('__hold__');
        request.onsuccess = () => {
          w.hold.active = true;
          if (!w.hold.release) keepAlive();
        };
      };
      keepAlive();
      tx.oncomplete = () => db.close();
    };
  });
  await expect.poll(() => holder.evaluate(() => (window as unknown as { hold: { active: boolean } }).hold.active)).toBe(true);
  try {
    await page.getByTestId('approve-screen').tap();
    await expect(page.getByTestId('review-grid').last().getByTestId('review-tile').first()).not.toHaveAttribute('data-candidate', id);
    await page.reload();
  } finally {
    await holder.evaluate(() => { (window as unknown as { hold: { release: boolean } }).hold.release = true; });
  }
  await expect(page.locator('[data-testid="review-tile"]').first()).toHaveAttribute('data-candidate', id);
  await expect(page.locator('[data-testid="review-tile"]').first()).toHaveAttribute('data-mark', 'wrong');
});
