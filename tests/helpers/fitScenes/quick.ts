// PLAN FIT2: Quick workout: the target pick, the curate deck, the review and its sheets, and the swipe
// builder (minutes, deck).
import { expect, type Page } from '../../fixtures';
import { card, pastIntake, pickTarget, waitForTargets } from '../quick';
import { openBuilder, pickMinutes } from '../builder';
import { usePlan } from '../../workout-helpers';
import { stillBox } from '../touch';
import { EQUIPMENT_IDS } from '../../../src/db/types';
import { closeSheet } from './today';
import type { Step } from './types';

const dialog = (page: Page) => page.getByRole('dialog');

export async function quick(page: Page, step: Step) {
  await pastIntake(page);
  await usePlan(page);
  await page.goto('./#/quick?min=30');
  await waitForTargets(page);
  await step(page, 'Quick target pick', 'MAY SCROLL', 'a menu of Your plan and eight targets, each with its fact line (the time chips above): a list');
  await pickTarget(page);
  await expect(card(page)).toBeVisible();
  // PLAN Q5: the review list is on the same page, under the deck (one page, scrolled).
  await expect(page.getByTestId('review-list').or(page.getByTestId('ready-list')).first()).toBeAttached();
  await step(page, 'Quick deck and review', 'MAY SCROLL', 'one card at a time, the review list (every move, to reorder or remove) under it by design (PLAN Q5); the card and Start on the first screen', { primary: page.getByTestId('quick-start') });
  const handle = page.getByTestId('review-handle').first();
  if (await handle.isVisible().catch(() => false)) {
    await handle.tap();
    if (await dialog(page).isVisible({ timeout: 3000 }).catch(() => false)) {
      await step(page, 'Move sheet (review)', 'MUST FIT', 'one decision: move up or down');
      await closeSheet(page);
    }
  }
  const add = page.getByTestId('review-add');
  if (await add.isEnabled().catch(() => false)) {
    await add.tap();
    await expect(dialog(page)).toBeVisible();
    await step(page, 'Add an exercise sheet (review)', 'MAY SCROLL', 'the exercises that fit: a list');
    await closeSheet(page);
  }
  const gear = page.getByTestId('review-gear');
  if (await gear.isEnabled().catch(() => false)) {
    await gear.tap();
    await expect(dialog(page)).toBeVisible();
    await step(page, 'Gear for this workout sheet', 'MUST FIT', 'a short form: the gear here today, one Done');
    await closeSheet(page);
  }
}

export async function builder(page: Page, step: Step) {
  await pastIntake(page);
  await openBuilder(page, 30);
  await step(page, 'Builder minutes', 'MUST FIT', 'one decision: how long');
  await pickMinutes(page, 30);
  await step(page, 'Builder deck', 'MUST FIT', 'one card at a time: add or skip, the time meter, Start', { primary: page.getByTestId('builder-start') });
}

/**
 * DECK1's second pass: a full gym pull day at 60 min, Swap until "You have seen every option. Here they
 * are again." shows above the card; the card's buttons and Start must stay on the first screen (SE too).
 */
export async function deckAgain(page: Page, step: Step) {
  await pastIntake(page, [...EQUIPMENT_IDS]);
  await page.goto('./#/quick?min=60');
  await waitForTargets(page);
  await pickTarget(page, 'pull');
  const name = page.getByTestId('deck-name');
  const again = page.getByTestId('deck-again');
  for (let i = 0; i < 60 && !(await again.isVisible()); i++) {
    const before = (await name.textContent()) ?? '';
    await page.getByTestId('deck-swap').tap();
    await expect.poll(async () => (await name.textContent()) ?? '').not.toBe(before);
    await stillBox(card(page));
  }
  await expect(again).toBeVisible();
  await step(page, 'Quick deck (second pass line)', 'MAY SCROLL', 'DECK1\'s "You have seen every option" line over the card, the review list under it by design; the card\'s Swap and Keep and Start on the first screen', {
    primary: page.getByTestId('quick-start'),
    first: [again, page.getByTestId('deck-swap'), page.getByTestId('deck-keep'), page.getByTestId('quick-start')],
  });
}
