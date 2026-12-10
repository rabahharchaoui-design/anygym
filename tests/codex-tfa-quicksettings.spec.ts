import { expect, test } from './fixtures';
import { card, pastIntake, pickTarget } from './helpers/quick';
import { dbAll } from './workout-helpers';

// audit-commits-20261203-1 finding 1 (MAJOR): a deck saved before row keys (Q3a1) keeps its swaps and place.
// Fixed in TF1-quicksettings: deckMemory.legacyDeckKey opens a focus idea's deck as its target row.
test('legacy concept key restores the open deck and swaps', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await pastIntake(page);
  await page.getByTestId('build-card').tap();
  await page.getByTestId('min-45').tap();
  await pickTarget(page, 'chest');
  await page.getByTestId('deck-keep').tap();
  await expect(page.getByTestId('deck-count')).toHaveText(/^2 of /);
  const before = await page.getByTestId('deck-name').textContent();
  await page.getByTestId('deck-swap').tap();
  await expect(page.getByTestId('deck-name')).not.toHaveText(before!);
  const name = await page.getByTestId('deck-name').textContent();
  const count = await page.getByTestId('deck-count').textContent();
  const saved = await page.evaluate(() => {
    const deck = JSON.parse(sessionStorage.getItem('anygym.quickDeck')!);
    deck.key = 'focus:chest';
    sessionStorage.setItem('anygym.quickDeck', JSON.stringify(deck));
    return deck.deck;
  });
  await page.reload();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('deck-count')).toHaveText(count!);
  await expect(page.getByTestId('deck-name')).toHaveText(name!);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('anygym.quickDeck')!).deck)).toEqual(saved);
});

// bughunt-1203-0358-general finding 10 (MINOR): clearing the limit removes the old saved rack.
// Fixed in TF1-quicksettings: GymEquipment clears the saved rack (useEquipmentEdit.clearRange).
test('clearing the dumbbell limit clears the saved range', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await pastIntake(page, ['dumbbells', 'adjustable_bench']);
  const gym = (await dbAll<{ id: string; isActive: boolean; dumbbellRange: unknown }>(page, 'gyms')).find((g) => g.isActive)!;
  await page.goto(`./#/settings/gyms/${gym.id}/equipment`);
  const max = page.getByTestId('range-max');
  await expect(max).toHaveValue('50');
  await max.fill('');
  await expect.poll(async () => (await dbAll<{ id: string; dumbbellRange: unknown }>(page, 'gyms')).find((g) => g.id === gym.id)!.dumbbellRange).toBeNull();
  await page.reload();
  await expect(page.getByTestId('range-max')).toHaveValue('');
});
