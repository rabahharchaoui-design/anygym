// PLAN M18c: the Badges page under You. From You, open Badges: earned badges show their art and the
// date, locked ones their progress line, a tier family opens its ladder in the sheet; the page fits
// at the three iPhones and the 320 floor with the largest text (nothing cut, 48 pt targets, nothing
// under the tab bar); offline with no cached art the flat square stands with the name beside it.
// Shots (earned mix, all locked, ladder sheet, largest text) go to reports/monolith/m18c/.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { checkControls, checkLayout, fullyShown, simulateSafeAreas } from './helpers/layout';
import { largestTextExact } from './helpers/largeText';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
process.env.AUDIT_STATUS ??= '/tmp/m18c-shots.md';

const SHOTS = 'reports/monolith/m18c';
const SQUAT = 'barbell-back-squat';

const put = (page: Page, records: Record<string, unknown[]>) =>
  page.evaluate(
    (recs) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(Object.keys(recs), 'readwrite');
          for (const n of Object.keys(recs)) for (const r of recs[n]!) tx.objectStore(n).put(r);
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );

/** 12 finished workouts (5 x 135 lb squats each) and four stored badges, at fixed past times. */
async function seedEarned(page: Page) {
  const now = Date.now();
  const sessions = Array.from({ length: 12 }, (_, i) => ({ id: `bd-${i}`, gymId: 'gym', startedAt: now - (i + 1) * 3_600_000, endedAt: now - (i + 1) * 3_600_000 + 3_000_000, imported: false, exerciseIds: [SQUAT] }));
  const sets = sessions.map((s) => ({ id: `${s.id}-set`, sessionId: s.id, exerciseId: SQUAT, order: 0, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } }));
  const at = now - 3_000_000;
  await put(page, {
    sessions,
    sets,
    badges: ['first-workout', 'new-pr', 'workouts-t1', 'lifted-t1'].map((id) => ({ id, earnedAt: at, sessionId: 'bd-0' })),
  });
}

async function openBadges(page: Page) {
  await simulateSafeAreas(page);
  await page.goto('./');
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await expect(page.getByTestId('badges-grid')).toBeVisible();
}

test('all locked: every badge shows its progress, the 12 M18 badges and the 6 of PLAN 5.3 @matrix', async ({ page }) => {
  await openBadges(page);
  const grid = page.getByTestId('badges-grid');
  await expect(grid.locator('[data-testid^="badge-"]')).toHaveCount(18);
  await expect(page.getByTestId('badge-streak-3')).toContainText('0 of 3 weeks');
  await expect(page.getByTestId('badge-new-pr')).toContainText('Set a new personal record');
  await expect(page.getByTestId('badge-workouts-t1')).toContainText('0 of 10 workouts');
  await expect(page.getByTestId('badge-lifted-t1')).toContainText('0 of 1,000 lb');
  await expect(page.getByTestId('badge-streak-3').locator('img')).toHaveAttribute('src', /badge-streak-3-locked\.png/);
  // PLAN 5.3: the run and gym badges are live, locked here (tests/badges-5.3.spec.ts checks their lines).
  for (const shown of ['Hotel hero', 'Half marathon', 'Plate master', 'Iron week', '5K', '10K']) await expect(grid).toContainText(shown);
  await checkLayout(page);
  await shotIn(page, SHOTS, 'all-locked');
});

test('earned badges show their art and date, locked ones their progress; the tier text is the finish screen one @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await page.goto('./');
  await seedEarned(page);
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  const first = page.getByTestId('badge-first-workout');
  await expect(first).toContainText(/Earned .*\d{4}/);
  await expect(first.locator('[data-state="art"] img')).toHaveAttribute('src', /badge-first-workout\.png$/);
  const workouts = page.getByTestId('badge-workouts-t1');
  await expect(workouts).toContainText('Earned');
  await expect(workouts).toContainText('12 of 50 workouts');
  await expect(workouts.locator('.num')).toHaveText('10 workouts');
  await expect(page.getByTestId('badge-lifted-t1').locator('.num')).toHaveText('1k lb');
  await expect(page.getByTestId('badge-streak-7')).toContainText('of 7 weeks');
  await expect(page.getByTestId('badge-streak-7').locator('img')).toHaveAttribute('src', /-locked\.png$/);
  await checkLayout(page);
  await checkControls(page);
  await shotIn(page, SHOTS, 'earned-mix');
});

test('a tier family opens its ladder in the sheet @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await page.goto('./');
  await seedEarned(page);
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await page.getByTestId('badge-workouts-t1').click();
  const sheet = page.getByRole('dialog', { name: 'Badge tiers' });
  await expect(sheet).toContainText('Workouts 10 workouts · Earned');
  await expect(sheet).toContainText('Workouts 50 workouts · Locked');
  await expect(sheet).toContainText('Workouts 100 workouts · Locked');
  await expect(sheet).toContainText('12 of 50 workouts');
  await shotIn(page, SHOTS, 'ladder-sheet');
});

test('fits with the largest text: nothing cut, targets 48 pt, nothing under the tab bar @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await page.goto('./');
  await seedEarned(page);
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await expect(page.getByTestId('badge-workouts-t1')).toBeVisible();
  await largestTextExact(page);
  // Every badge of the grid, not a sample: each text inside its own cell (the cell is a column of the
  // grid, so text poking out of it runs into the next badge), and each cell inside the screen.
  const problems = await page.getByTestId('badges-grid').evaluate((grid) => {
    const out: string[] = [];
    for (const cell of Array.from(grid.children)) {
      const c = cell.getBoundingClientRect();
      if (c.left < 0 || c.right > innerWidth) out.push(`${cell.getAttribute('data-testid')} cell outside the screen`);
      for (const span of Array.from(cell.querySelectorAll('span'))) {
        const r = span.getBoundingClientRect();
        if (r.width && (r.left < c.left - 1 || r.right > c.right + 1)) out.push(`${cell.getAttribute('data-testid')} "${span.textContent}" sticks out of its cell`);
      }
    }
    return out;
  });
  expect(problems).toEqual([]);
  for (const id of ['first-workout', 'streak-30', 'week-complete', 'comeback', 'workouts-t1', 'lifted-t1']) {
    const item = page.getByTestId(`badge-${id}`);
    await item.scrollIntoViewIfNeeded();
    for (const text of await item.locator('span').all()) if (await text.isVisible()) expect(await fullyShown(text), `${id} text fully shown`).toBe(true);
  }
  await page.getByTestId('badge-lifted-t1').scrollIntoViewIfNeeded();
  await checkLayout(page, { primary: page.getByTestId('badge-lifted-t1') });
  await checkControls(page);
  await shotIn(page, SHOTS, 'largest-text');
});

test('offline with no cached art: a flat square with the name beside it, no broken picture @matrix', async ({ page, context }) => {
  await openBadges(page);
  await page.goBack();
  await context.setOffline(true);
  await page.getByTestId('settings-badges').click();
  const item = page.getByTestId('badge-new-pr');
  await expect(item.locator('[data-state="words"]')).toBeVisible();
  await expect(item.locator('img')).toHaveCount(0);
  await expect(item.getByRole('img', { name: 'New PR' })).toBeVisible();
  await expect(item).toContainText('New PR');
  const box = await item.locator('[data-state="words"]').boundingBox();
  expect(box?.width).toBe(64);
  expect(box?.height).toBe(64);
  await checkLayout(page);
});
