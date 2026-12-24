// The areas a card's name needs (a Full body circuit: a real leg lift, a push and a pull), kept in
// reach of the move count. The generator fills slots in order and stops at the count, so earlier
// slots (abs, a second leg move) could take the last places before the only slot this gym can fill
// for a needed area (a curl, when the gym has no row or pulldown with a sure demo); and a slot takes
// its pattern's first move, so a newly sure isolation (a cable kickback) could push the one compound
// of that pattern (a glute bridge) off a card that needs a real leg lift. Either way the card was lost.
import type { Slot } from '../generatorRules';
import type { Profile } from '../order';
import type { Pattern } from '../swap';

/** One area a name needs: a move of these patterns, and (when said) of this kind. */
export type Need = { patterns: ReadonlySet<Pattern>; ok?: (p: Profile) => boolean };

const meets = (need: Need, p: Profile) => p.pattern !== null && need.patterns.has(p.pattern) && (!need.ok || need.ok(p));

/** The needs the moves miss. */
export const missingNeeds = (needs: readonly Need[], ps: readonly Profile[]): Need[] => needs.filter((n) => !ps.some((p) => meets(n, p)));

/** A try: the slot order, and whether the need's patterns hold only moves of its kind. */
export type NeedTry = { slots: Slot[]; strict: Need | null };

/**
 * The tries for the first need the moves miss: each of its slots in turn moved up right after the
 * lead slot (the lead stays first), then the same orders with its patterns held to its kind.
 * Empty when nothing is missing.
 */
export function needTries(slots: readonly Slot[], needs: readonly Need[], ps: readonly Profile[]): NeedTry[] {
  const need = missingNeeds(needs, ps)[0];
  if (!need) return [];
  const orders = [[...slots], ...slots.flatMap((sl, i) => (i > 0 && need.patterns.has(sl.pattern) ? [[slots[0]!, sl, ...slots.slice(1).filter((x) => x !== sl)]] : []))];
  return [...orders.slice(1).map((o) => ({ slots: o, strict: null })), ...(need.ok ? orders.map((o) => ({ slots: o, strict: need })) : [])];
}

/** May this move fill a slot under a strict try (a move of the need's patterns must be of its kind). */
export const allowedBy = (strict: Need | null, p: Profile): boolean => !strict || p.pattern === null || !strict.patterns.has(p.pattern) || meets(strict, p);
