// PLAN Q8: what a swipe means on the shared deck, by an explicit mode. 'curate' (the default) is the
// Quick curate deck, the plan day preview, the intake and the owner review, exactly as before: right
// keeps, left swaps (when there is something to swap in), a hold hides. 'builder' is Quick's swipe
// builder (SPEC 20.3 addendum): right adds, left skips (always possible), no hold, no swap preview,
// and a press that starts at the screen's left edge is left alone, so it never turns into a swipe
// while the system's back gesture is starting.

export type DeckMode = 'curate' | 'builder';

/** Points from the screen's left edge where the builder deck (and, PLAN Q4, Quick's curate deck) takes no swipe (the back gesture's strip is 20). */
export const EDGE_DEAD_ZONE = 24;

export type DeckRules<T> = {
  /** A left swipe decides (else the card resists and shakes). */
  canLeft: boolean;
  /** What a left drag shows underneath (undefined: the next card, as a plain deck). */
  swapIn: T | null | undefined;
  /** A long press runs onNever. */
  hold: boolean;
  /** A press starting left of this x (px from the screen's left edge) is not a swipe. */
  deadZone: number;
};

/** The rules of a deck in `mode`; curate hands back exactly what the screen passed (PLAN Q4: `edge` opts its dead zone in). */
export function deckRules<T>(mode: DeckMode, given: { canSwap: boolean; swapIn?: T | null; hold: boolean; edge?: boolean }): DeckRules<T> {
  if (mode === 'builder') return { canLeft: true, swapIn: undefined, hold: false, deadZone: EDGE_DEAD_ZONE };
  return { canLeft: given.canSwap, swapIn: given.swapIn, hold: given.hold, deadZone: given.edge ? EDGE_DEAD_ZONE : 0 };
}
