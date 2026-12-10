import { test, expect } from './fixtures';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-screen-quick-20261207.md finding 3; SPEC 20.3 and 13.1: a permanent hide
// must not be confirmed when it could not be saved, and the user can retry it.
// Flipped with PLAN Q3c (the open bug of Dec 10 is fixed in src/screens/quick/useDeck.ts): no longer expected to fail.
test('a failed permanent hide is reported and can be saved on retry @matrix', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'push');
  const id = await card(page).getAttribute('data-exercise');
  expect(id).toBeTruthy();

  await page.evaluate(() => {
    const w = window as unknown as { hideWriteFailures: number; realProfilePut: typeof IDBObjectStore.prototype.put };
    w.hideWriteFailures = 0;
    w.realProfilePut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'profile') {
        w.hideWriteFailures++;
        throw new DOMException('Synthetic hide write failure', 'QuotaExceededError');
      }
      return w.realProfilePut.apply(this, args);
    };
  });
  await page.getByTestId('deck-never').tap();
  await expect.poll(() => page.evaluate(() => (window as unknown as { hideWriteFailures: number }).hideWriteFailures)).toBeGreaterThan(0);
  const profile = (await dbAll<{ dislikes?: { never?: string[] } }>(page, 'profile'))[0];
  expect(profile?.dislikes?.never ?? []).not.toContain(id);
  await expect(page.getByTestId('deck-hint')).not.toContainText(/hidden/i);
  await expect(page.getByText(/could not|couldn't|unable to|try again/i).first()).toBeVisible();

  await page.evaluate(() => {
    IDBObjectStore.prototype.put = (window as unknown as { realProfilePut: typeof IDBObjectStore.prototype.put }).realProfilePut;
  });
  await page.getByRole('button', { name: /retry|try again/i }).tap();
  await expect.poll(async () => (await dbAll<{ dislikes?: { never?: string[] } }>(page, 'profile'))[0]?.dislikes?.never ?? []).toContain(id);
  await expect(page.getByText(/hidden/i).first()).toBeVisible();
});
