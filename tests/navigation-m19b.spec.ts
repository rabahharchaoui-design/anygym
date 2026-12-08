import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, pastIntake } from './helpers/quick';

// PLAN M19b (docs/ux-polish-m19.md): back labels match tab names ("You", not "Back to Settings"),
// and History's detail pages keep the tab bar with History lit.
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main', includeHidden: true });

test('M19b You\'s pages go back to "You": the word shows, the name says it @matrix', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/settings/gyms');
  await expect(page.getByRole('heading', { level: 1, name: 'Gyms' })).toBeVisible();
  const back = page.getByRole('link', { name: 'Back to You' });
  await expect(back).toHaveText('You');
  const box = (await back.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole('link', { name: /Back to Settings/ })).toHaveCount(0);
  await back.tap();
  await expect(page.getByRole('heading', { level: 1, name: 'You', exact: true })).toBeVisible();
});

test('M19b a workout in History keeps the tab bar, History lit, and its back says "History" @matrix', async ({ page }) => {
  await pastIntake(page);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, {
    sessions: [{ id: 'm19b-s', gymId: gym.id, startedAt: Date.now() - 3_600_000, endedAt: Date.now() - 1_800_000, exerciseIds: ['barbell-back-squat'] }],
    sets: [{ id: 'm19b-set', sessionId: 'm19b-s', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', reps: 5 }],
  });
  await page.goto('./#/history/m19b-s');
  const back = page.getByRole('link', { name: 'Back to History' });
  await expect(back).toBeVisible();
  await expect(back).toHaveText('History');
  await expect(nav(page)).not.toHaveAttribute('data-hidden', /.*/);
  await expect(nav(page).getByRole('link', { name: 'History', exact: true })).toHaveAttribute('aria-current', 'page');
  await nav(page).getByRole('link', { name: 'Today', exact: true }).tap();
  await expect(nav(page).getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('M19b other pushed screens still hide the bar (a gym under You) @matrix', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/settings/gyms');
  await expect(page.getByRole('heading', { level: 1, name: 'Gyms' })).toBeVisible();
  await expect(nav(page)).toHaveAttribute('data-hidden', 'true');
});
