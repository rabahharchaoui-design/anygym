// PLAN Q6: the pure parts of Quick's moments (the screens play them, src/screens/quick/quickMoments.ts
// and components/deck/deckMoments.ts). Numbers in, numbers and words out.

/** A line of type on screen: its box's left and top, its font size and its line height, in px. */
export type TypeBox = { left: number; top: number; font: number; line: number };

/**
 * The tapped target's type growing into the deck title: the transform (origin 0 0) that draws a copy
 * of the row's title, placed at `from`, exactly where the title's first line sits at `to`. The scale
 * is the ratio of the two font sizes (the words may differ: "Full body" opens "Full body circuit"),
 * and the glyph tops line up (each line's half leading taken out), so the end frame is the title.
 */
export function growTransform(from: TypeBox, to: TypeBox): { x: number; y: number; scale: number } {
  if (!(from.font > 0) || !(to.font > 0)) return { x: 0, y: 0, scale: 1 };
  const scale = to.font / from.font;
  const lead = (b: TypeBox) => Math.max(0, b.line - b.font) / 2;
  return { x: to.left - from.left, y: to.top + lead(to) - from.top - scale * lead(from), scale };
}

/** What a decided card was: the deck's three decisions. */
export type DeckDecision = 'keep' | 'swap' | 'remove';

/**
 * The stamp a decided card leaves: exactly what happened. Keep is "Keep"; Swap is "Swap" only when a
 * swap really happens (something fits to put in); Remove has its own Undo line, so no stamp.
 */
export function stampFor(decision: DeckDecision, canSwap: boolean): 'Keep' | 'Swap' | null {
  if (decision === 'keep') return 'Keep';
  if (decision === 'swap') return canSwap ? 'Swap' : null;
  return null;
}
