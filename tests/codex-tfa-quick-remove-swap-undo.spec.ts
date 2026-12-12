import { expect, test } from './fixtures';
import { card, deckItems, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { stillBox } from './helpers/touch';

// SPEC 20.3 and 13: Swap changes the workout; Undo reverses the removal.
// audit-audit-commits-20261211-11.md finding 1: Undo currently discards a later swap.
test('undoing a removal preserves a later swap in the Quick workout', async ({ page }) => {
  test.fail();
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
