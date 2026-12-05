import { test, expect } from './fixtures';
import { usePlan } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// SPEC 2 and 7.4; audit-audit-screen-today-20261129.md finding 1.
test('a failed time trim tells the user instead of silently opening the full workout @matrix', async ({ page }) => {
  test.fail();
  await usePlan(page);
  await page.getByTestId('day-card-time').tap();
  const sheet = page.getByRole('dialog', { name: 'How much time today?' });
  await sheet.getByRole('radio', { name: '20', exact: true }).tap();
  await sheet.getByRole('button', { name: 'Apply to this workout' }).tap();
  await expect(page.getByTestId('day-card-fits')).toHaveText('Shortened to fit 20 min');
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'sessions' && value?.trim) {
        sessionStorage.setItem('tfa-trim-write', 'failed');
        throw new DOMException('injected trim write failure', 'UnknownError');
      }
      return key === undefined ? original.call(this, value) : original.call(this, value, key);
    };
  });
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tfa-trim-write'))).toBe('failed');
  await expect(page.getByText(/could not|couldn't|failed|try again/i).first(), 'the failed trim is visible to the user').toBeVisible();
});
