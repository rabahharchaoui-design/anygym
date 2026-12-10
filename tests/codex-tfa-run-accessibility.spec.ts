import { expect, test } from './fixtures';
import { live, startRun } from './helpers/run';

test.use({ serviceWorkers: 'block', locale: 'en-GB' });

// SPEC 13.3 requires accessible controls. A click with detail 0 models an assistive
// technology activation, without claiming to substitute for testing actual VoiceOver.
// bughunt-1130-1039-tests.md finding 6: the hold controls have no activation path.
test('assistive activation offers a cancellable way to end a run @matrix', async ({ page, context }) => {
  await startRun(page, context);
  await page.getByTestId('live-end').dispatchEvent('click', { detail: 0 });
  const dialog = page.getByRole('dialog', { name: 'End run' });
  await expect(dialog, 'assistive activation offers an end confirmation').toBeVisible();
  await expect(dialog.getByRole('button', { name: /cancel/i })).toBeVisible();
  await dialog.getByRole('button', { name: /end/i }).click();
  await expect(page.getByTestId('run-summary')).toBeVisible();
});

// bughunt-1130-1039-tests.md finding 6: Unlock is the only control when locked.
test('assistive activation offers a cancellable way to unlock a run @matrix', async ({ page, context }) => {
  await startRun(page, context);
  await page.getByTestId('live-lock').tap();
  await expect(live(page)).toHaveAttribute('data-locked', 'true');
  await page.getByTestId('live-unlock').dispatchEvent('click', { detail: 0 });
  const dialog = page.getByRole('dialog', { name: 'Unlock' });
  await expect(dialog, 'assistive activation offers an unlock confirmation').toBeVisible();
  await expect(dialog.getByRole('button', { name: /cancel/i })).toBeVisible();
  await dialog.getByRole('button', { name: /unlock/i }).click();
  await expect(live(page)).not.toHaveAttribute('data-locked', 'true');
});
