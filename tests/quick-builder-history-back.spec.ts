import { expect, test } from './fixtures';
import { meterMinutes, openBuilder, pickMinutes } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { TODAY } from './helpers/back';

// Open bug (Dec 12; PLAN Q4, SPEC 13.4 and 23.1): the browser's or Android's own Back from the swipe
// builder's deck goes one step, as the on-screen Back and the edge swipe do: to the minutes, with what
// was added kept. The deck step owns one history entry (same URL, ui/sheetHistory.ts), never a URL
// parameter.

test('browser Back from the Quick builder deck goes to the minutes and keeps the picks @matrix', async ({ page }) => {
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 30);
  await page.getByTestId('builder-add').tap();
  await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
  const minutes = await meterMinutes(page);
  const url = page.url();
  await page.goBack();
  await expect(page.getByTestId('builder-time')).toBeVisible();
  expect(page.url()).toBe(url);
  await pickMinutes(page, 30);
  await expect.poll(() => meterMinutes(page)).toBe(minutes);
});

test('the on-screen Back uses up the deck entry: browser Back afterwards leaves Quick, never reopens the deck @matrix', async ({ page }) => {
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 30);
  await page.getByRole('button', { name: /^Back/ }).first().tap();
  await expect(page.getByTestId('builder-time')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(TODAY);
  await expect(page.getByTestId('builder-deck')).toHaveCount(0);
});
