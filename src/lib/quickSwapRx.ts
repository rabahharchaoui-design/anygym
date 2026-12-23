// PLAN SWAP1: the numbers a Quick deck card gets when its move is swapped (the curate deck's left swipe,
// "Show me 6", a hide with a move to put in, the gear filter). One rule for every way in: the generator's
// answer for the new move (lib/swapPrescription.ts), from the card's first move and numbers. Pure.
import type { QuickItem } from './quick';
import { numbersOf } from './quickDeck';
import { STYLES, type StyleId } from './quickStyles';
import { swapPrescription, type RxDeps, type RxPerson, type SlotNumbers } from './swapPrescription';

export type DeckRx = {
  person: RxPerson;
  deps: RxDeps;
  /** The card's idea: a plan day keeps the slot's sets (its workout's Finish counts them); a style's own reps by kind. */
  concept: { id: string; plan?: unknown };
};

/** What `item` becomes when `to` takes its place: `to`'s own numbers, or the card's first numbers back for its first move. */
export function deckSwapNumbers(item: QuickItem, to: string, rx: DeckRx): SlotNumbers {
  const base = item.base ?? { id: item.id, ...numbersOf(item) };
  const style = rx.concept.id in STYLES ? STYLES[rx.concept.id as StyleId] : undefined;
  const out = swapPrescription(rx.person, rx.deps, base.id, base, to, {
    sets: rx.concept.plan ? 'slot' : 'own',
    grouped: item.group !== undefined,
    ...(style?.reps ? { classReps: style.reps } : {}),
  });
  return numbersOf(out);
}
