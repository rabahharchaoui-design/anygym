// Grok run audit Dec 24: on the run start screen, indoors with location allowed, no position comes
// within the 20 s timeout and the chip says "No GPS signal". Try again must really try again: the
// chip goes back to "Finding GPS" at once on a fresh watch, and the first position makes it ready.
// The phone's location is stubbed here so the test decides when (and whether) a position comes.
import { expect, test } from './fixtures';
import { failWatches, fixOnNewest, heldGps, pocketSeen, watches } from './helpers/run';

test.skip(() => test.info().project.name !== 'iPhone 15', 'one WebKit phone: GPS chip states, not layout');

test('No GPS signal, then Try again: back on Finding GPS at once, on a fresh watch, and ready at the first position', async ({ page }) => {
  await heldGps(page);
  await pocketSeen(page);
  await page.goto('./#/run');
  const chip = page.getByTestId('gps-chip');
  await expect(chip).toHaveAttribute('data-status', 'searching');
  await expect.poll(() => watches(page)).toBe(1);

  await failWatches(page, 3);
  await expect(chip).toHaveAttribute('data-status', 'no-signal');
  await expect(chip).toContainText('No GPS signal');

  await chip.tap();
  await page.getByTestId('gps-sheet').getByTestId('gps-retry').tap();
  await expect(page.getByTestId('gps-sheet')).toBeHidden();
  await expect(chip, 'Try again shows it is looking again').toHaveAttribute('data-status', 'searching');
  await expect(chip).toContainText('Finding GPS');
  expect(await watches(page), 'a fresh watch').toBe(2);

  await fixOnNewest(page);
  await expect(chip).toHaveAttribute('data-status', 'good');
  await expect(page.getByTestId('run-dot')).toBeVisible();
});
