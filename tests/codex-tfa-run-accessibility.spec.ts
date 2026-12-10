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

// TF1-run review: a tap, a mouse click and a quick touch never ask and never end the run; only an
// activation with nothing pressed (a click with detail 0) does. Also records the detail of the
// phone's own click after a tap, which the review asked about.
test('a tap, a mouse click or a quick touch on End never asks and never ends the run @matrix', async ({ page, context }) => {
  await startRun(page, context);
  const end = page.getByTestId('live-end');
  await page.evaluate(() => {
    const w = window as unknown as { tfaDetails: number[] };
    w.tfaDetails = [];
    document.addEventListener('click', (e) => w.tfaDetails.push(e.detail), true);
  });
  await end.tap();
  await end.click();
  const box = (await end.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  // Every one of them reached the page as a click.
  await expect.poll(() => page.evaluate(() => (window as unknown as { tfaDetails: number[] }).tfaDetails.length)).toBeGreaterThanOrEqual(3);
  // WebKit gives each of them detail 1 (an assistive activation has 0): that is what tells them apart.
  expect(await page.evaluate(() => (window as unknown as { tfaDetails: number[] }).tfaDetails)).not.toContain(0);
  await expect(page.getByTestId('hold-confirm')).toHaveCount(0);
  await expect(live(page)).toBeVisible();
  await expect(page.getByTestId('run-summary')).toHaveCount(0);
  // An activation with nothing pressed asks.
  await end.dispatchEvent('click', { detail: 0 });
  await expect(page.getByTestId('hold-confirm')).toBeVisible();
});
