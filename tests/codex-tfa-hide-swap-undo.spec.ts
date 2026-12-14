import { expect, test } from './fixtures';
import { card, deckItems, hideTop, pastIntake, pickTarget, startButton, waitForTargets } from './helpers/quick';
import { stillBox } from './helpers/touch';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-commits-20261214-5.md finding 1; SPEC 20.3: Swap selects the
// exercise for the slot, and Undo of Hide must preserve that later choice.
test('Undo Hide after swapping its replacement preserves the deck and started workout @matrix', async ({ page }) => {
  test.fail();
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));
  const original = await deckItems(page);
  const hidden = original[0]!;
  await hideTop(page);
  await expect.poll(async () => (await deckItems(page))[0]).not.toBe(hidden);
  const replacement = (await deckItems(page))[0]!;
  await page.getByTestId('deck-swap').tap();
  await expect.poll(async () => (await deckItems(page))[0]).not.toBe(replacement);
  const swapped = await deckItems(page);
  expect(swapped[0]).not.toBe(hidden);
  await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect.poll(async () => (await dbAll<{ dislikes?: { never?: string[] } }>(page, 'profile'))[0]?.dislikes?.never ?? []).not.toContain(hidden);
  expect.soft(await deckItems(page), 'Undo must keep the later swap without restoring a second exercise in its slot').toEqual(swapped);
  await startButton(page).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  const sessions = await dbAll<{ endedAt?: number; exerciseIds: string[] }>(page, 'sessions');
  const active = sessions.filter((s) => s.endedAt === undefined);
  expect(active).toHaveLength(1);
  expect.soft(active[0]!.exerciseIds, 'the started workout must contain exactly the selected deck').toEqual(swapped);
});
