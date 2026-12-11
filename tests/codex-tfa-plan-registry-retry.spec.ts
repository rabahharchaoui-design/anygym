import { test, expect } from './fixtures';
import { dbAll, navIdle } from './workout-helpers';

test.use({ intake: 'fresh', viewport: { width: 393, height: 852 } });

// SPEC 7.3 and 13.1: a generated plan remains available, and a load error says what
// happened and what to do. audit-audit-screen-plans-20261207.md, MAJOR finding 1.
// Open bug Dec 10: fixed (PlansScreen shows the registry's LoadError, never "Pick one" for a failed read).
test('the Plan tab can retry loading the active generated plan @matrix', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'about', answers: {
      goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' },
      focus: ['balance'], experience: '3y', days: 4, minutes: 60, place: 'full', equipmentFor: 'full',
      style: 'mix', cardio: 'little',
    },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'about');
  await page.getByTestId('skip').tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await navIdle(page);
  await page.getByTestId('reveal-cta').locator('button[data-variant="primary"]').tap();
  await expect(page).toHaveURL(/#\/$/);
  const generated = (await dbAll<{ id: string; source: string }>(page, 'plans')).find((p) => p.source === 'generated');
  expect(generated, 'a generated plan was saved').toBeDefined();
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: generated!.id }]);

  // A fresh page clears the in-memory registry. Fail only its first plans cursor;
  // the marker establishes that the intended read actually failed.
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.openCursor;
    IDBObjectStore.prototype.openCursor = function (...args) {
      if (this.name === 'plans' && !sessionStorage.getItem('tfa-registry-failed')) {
        sessionStorage.setItem('tfa-registry-failed', 'yes');
        throw new DOMException('injected plans registry read failure', 'UnknownError');
      }
      return original.apply(this, args);
    };
  });
  await page.goto('about:blank');
  await page.goto('./#/plans');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tfa-registry-failed'))).toBe('yes');
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: generated!.id }]);
  expect(await dbAll(page, 'plans')).toContainEqual(expect.objectContaining({ id: generated!.id, source: 'generated' }));
  await expect(page.getByText(/could not load your plans/i)).toBeVisible();
  await expect(page.getByTestId('plan-line')).not.toContainText('Pick one');
  await page.getByRole('button', { name: /try again|retry/i }).tap();
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
  await expect(page.getByTestId(`plan-${generated!.id}`)).toBeVisible();
});
