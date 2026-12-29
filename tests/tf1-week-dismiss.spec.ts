import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, usePlan } from './workout-helpers';

// TF1 carry-over 4 (open bug: "Which days this week?" reopened after a refresh). Closing it is kept
// for the week; when that small write fails it still closes, says so, and asks again next time.
async function weekly(page: Page) {
  await page.clock.setFixedTime(new Date(2026, 10, 16, 10));
  await usePlan(page);
  const profiles = await dbAll<Record<string, unknown> & { intake?: Record<string, unknown> }>(page, 'profile');
  await dbPut(page, { profile: [{ id: 'me', createdAt: 1, ...profiles[0], welcomeTour: 'done', intakeDoneAt: 1, intake: { ...profiles[0]?.intake, scheduleStyle: 'weekly' } }] });
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Which days this week?' })).toBeVisible();
}

test('closing the weekly question is kept after a reload, until the next week @matrix', async ({ page }) => {
  await weekly(page);
  const sheet = page.getByRole('dialog', { name: 'Which days this week?' });
  await sheet.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(sheet).toBeHidden();
  await expect.poll(async () => (await dbAll<{ weeklyScheduleClosedWeek?: string }>(page, 'profile'))[0]?.weeklyScheduleClosedWeek).toBeTruthy();
  await page.reload();
  await expect(page.getByTestId('week-schedule-open')).toBeVisible();
  await expect(sheet).toBeHidden();
  await page.getByTestId('week-schedule-open').tap();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(sheet).toBeHidden();
  await page.clock.setFixedTime(new Date(2026, 10, 23, 10));
  await page.reload();
  await expect(sheet).toBeVisible();
});

test('a failed close write still closes the sheet, says so, and asks again next time @matrix', async ({ page }) => {
  await weekly(page);
  const sheet = page.getByRole('dialog', { name: 'Which days this week?' });
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    // The save and its one retry after the cached pictures went (db/writeFreeingRoom.ts) both find no room.
    let left = 2;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'profile') {
        if (--left === 0) IDBObjectStore.prototype.put = original;
        throw new DOMException('Test write failure', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await sheet.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Could not save that. It asks again next time.', { exact: true })).toBeVisible();
  expect((await dbAll<{ weeklyScheduleClosedWeek?: string }>(page, 'profile'))[0]?.weeklyScheduleClosedWeek).toBeUndefined();
  await page.reload();
  await expect(sheet).toBeVisible();
});
