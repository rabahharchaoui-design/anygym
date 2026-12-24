// Bug hunt Dec 24, item 6: a failed read of the plan in use is said as a failed read with Try again,
// never "Pick one" (SPEC 13.1: no false empty state).
import { expect, test } from './fixtures';
import { usePlan } from './workout-helpers';

test('the Plan tab says a failed plan read plainly and Try again shows the plan', async ({ page }) => {
  await usePlan(page);
  // Every read of the plan in use fails while the flag is set (the app's own reads, from the start).
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'planState' && key === 'active' && sessionStorage.getItem('fail-plan-read') === 'on') {
        sessionStorage.setItem('fail-plan-read-hit', 'yes');
        throw new DOMException('injected plan read failure', 'UnknownError');
      }
      return original.call(this, key);
    };
  });
  await page.evaluate(() => sessionStorage.setItem('fail-plan-read', 'on'));
  await page.goto('./#/plans');
  await page.reload();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('fail-plan-read-hit')), { message: 'the plan read was failed' }).toBe('yes');
  const error = page.getByTestId('load-error');
  await expect(error).toContainText('Could not read your plan');
  await expect(page.getByTestId('plan-line')).not.toContainText('Pick one');

  await page.evaluate(() => sessionStorage.setItem('fail-plan-read', 'off'));
  await error.getByRole('button', { name: 'Try again' }).tap();
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  await expect(page.getByTestId('plan-line')).toContainText("You're on:");
});
