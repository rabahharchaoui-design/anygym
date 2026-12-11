// PLAN Q6: the pure parts of Quick's moments (the screens play them, src/screens/quick/quickMoments.ts
// and components/deck/deckMoments.ts). Numbers in, numbers and words out.
import { DUR, QUICK_SPRING } from '../ui/motion';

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

/**
 * A damped spring (mass 1, spring constant k, damping c) from 0 to 1, sampled into CSS linear() over the time it takes to settle
 * (inside 0.5% of the end), so WAAPI and CSS can run it on the compositor for any duration. Pure.
 */
export function springLinear(k: number, c: number, points = 24): string {
  const w = Math.sqrt(k);
  const z = c / (2 * w);
  const wd = w * Math.sqrt(Math.max(1e-6, 1 - z * z));
  const at = (t: number) => (z < 1 ? 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t)) : 1 - Math.exp(-w * t) * (1 + w * t));
  // The settle time: the last moment the curve is more than 0.5% away from the end.
  let end = 0;
  for (let t = 0; t < 3; t += 0.001) if (Math.abs(1 - at(t)) > 0.005) end = t;
  const parts = ['0'];
  for (let i = 1; i < points; i++) parts.push(`${Number(at((end * i) / points).toFixed(4))} ${Number(((100 * i) / points).toFixed(2))}%`);
  parts.push('1 100%');
  return `linear(${parts.join(', ')})`;
}

/** PLAN Q6: motion.ts QUICK_SPRING as a CSS linear() curve, for WAAPI (the Quick moments' easing). */
export const QUICK_EASE = springLinear(QUICK_SPRING.stiffness, QUICK_SPRING.damping);

/**
 * PLAN Q6: Quick's five moments (their durations are motion.ts DUR tokens; kept here, in Quick's own
 * lazy file, so the first download does not carry them), each inside the tap and navigation budgets (at most 280 ms). Reduce
 * Motion: every one is DUR.reduced, opacity only. `stampScale` and `flipTurn` are where a stamp and a
 * flipped card start; `collapseScale` and `collapseRise` where the deck ends as it collapses on Start.
 */
export const QUICK = {
  growMs: DUR.settle,
  fillMs: DUR.base,
  fillFrom: 0.8,
  stampMs: DUR.settle,
  stampScale: 1.2,
  flipMs: DUR.settle,
  flipTurn: 75,
  flipDepth: 900,
  collapseMs: DUR.nav,
  collapseScale: 0.92,
  collapseRise: 24,
  reducedMs: DUR.reduced,
} as const;
