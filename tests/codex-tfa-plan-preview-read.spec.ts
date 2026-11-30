import { expect, test } from './fixtures';
import { PROFILE } from './helpers/quick';
import { dbPut, usePlan } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// SPEC 13: errors say what happened and what to do, and screens must not get stuck.
// audit-audit-theme-empty-and-error-states-20261130.md, MAJOR finding 1.
test('a failed plan preview read offers Back and Retry, then opens the same preview @matrix', async ({ page }) => {
  test.fail();
  await usePlan(page);
  await dbPut(page, { profile: [PROFILE] });
  await page.reload();
  await expect(page.getByTestId('day-preview')).toBeVisible();

  // Fail the preview's planState read once, after Today has loaded. A marker proves
  // the fault actually reached the intended database read, rather than an unrelated UI timeout.
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'planState' && key === 'active' && location.hash.includes('preview=1') && !sessionStorage.getItem('tfa-preview-failed')) {
        sessionStorage.setItem('tfa-preview-failed', 'yes');
        throw new DOMException('injected preview read failure', 'UnknownError');
      }
      return original.call(this, key);
    };
  });
  await page.getByTestId('day-preview').tap();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tfa-preview-failed')), { message: 'the preview plan read was failed' }).toBe('yes');
  await expect(page.getByText(/could not (read|load)/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /back/i })).toBeVisible();
  const retry = page.getByRole('button', { name: /try again|retry/i });
  await expect(retry).toBeVisible();
  await retry.tap();
  await expect(page.getByTestId('deck-card')).toBeVisible();
});
