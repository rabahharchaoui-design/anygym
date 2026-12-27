import { expect, test } from './fixtures';
import { card, deckItems, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { dragRowUp, reviewIds } from './helpers/reviewDrag';

// PLAN Q5: one drag on every phone of the matrix (tests/quick-review-q5.spec.ts makes two in a row on the iPhones).
test('dragging the last Quick review row up keeps that order and the minutes @matrix', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await expect(card(page)).toBeVisible();
  const before = await reviewIds(page);
  expect(before.length).toBeGreaterThanOrEqual(2);
  const minutes = await page.getByTestId('review-minutes').textContent();
  const last = before[before.length - 1]!;

  await dragRowUp(page, last);

  const expected = [...before.slice(0, -2), last, before[before.length - 2]!];
  await expect.poll(() => reviewIds(page)).toEqual(expected);
  await expect.poll(() => deckItems(page)).toEqual(expected);
  expect(await page.getByTestId('review-minutes').textContent()).toBe(minutes);
});
