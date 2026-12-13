import { expect, test } from './fixtures';
import { card, deckItems, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { stillBox } from './helpers/touch';

// SPEC 20.3 and 13: Swap changes the workout; Undo reverses the removal.
// audit-audit-commits-20261211-11.md finding 1 (fixed): Undo put back the old deck and dropped a later swap.
test('undoing a removal preserves a later swap in the Quick workout', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));

  const original = await deckItems(page);
  expect(original.length).toBeGreaterThan(2);
  await page.getByTestId('deck-remove').tap();
  await expect.poll(() => deckItems(page)).toEqual(original.slice(1));
  await stillBox(card(page));
  await page.getByTestId('deck-swap').tap();
  await expect.poll(async () => (await deckItems(page))[0]).not.toBe(original[1]);
  const swapped = await deckItems(page);

  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect.poll(() => deckItems(page)).toEqual([original[0], ...swapped]);
});

// The review list's X is the same Remove (PLAN Q5): its Undo also puts back only that row, at its place.
test('undoing a review list removal puts the row back at its place and keeps a later swap', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));

  const original = await deckItems(page);
  expect(original.length).toBeGreaterThan(2);
  const row = page.getByTestId('review-row').nth(2);
  await row.getByTestId('review-remove').scrollIntoViewIfNeeded();
  await row.getByTestId('review-remove').click();
  await expect.poll(() => deckItems(page)).toEqual(original.filter((_, i) => i !== 2));
  await page.getByTestId('deck-swap').click();
  await expect.poll(async () => (await deckItems(page))[0]).not.toBe(original[0]);
  const swapped = await deckItems(page);

  await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => deckItems(page)).toEqual([...swapped.slice(0, 2), original[2], ...swapped.slice(2)]);
});
