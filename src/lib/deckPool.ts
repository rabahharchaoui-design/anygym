// PLAN DECK1 (B, C): the swap and curate decks' pool for one slot. Pure.
// B, deeper: today's pool first, unchanged (the same movement pattern, SPEC 7.2 and 20.3's swap, then
// FALLBACK's close patterns), now over the decks' ladders (data/patterns.ts DECK_SWAP_DATA: the usable
// candidates join each ladder last); then the close patterns only the decks use (DECK_NEAR: FALLBACK
// widened for the decks, so generated plans never change), then any other move of the same primary
// muscles that is no bigger a lift (accessory and variation moves). Every move DECK1 adds trains one of
// the slot's own PRIMARY muscles as ITS primary (SPEC 20.3: secondaries never count; a move whose primary
// muscle is not sure is never added). All fit the gym exactly as before and are never in another slot.
// C, no early dead end: when the fresh options run out, the moves skipped on this slot in this visit
// come back, least recently skipped first ("You have seen every option. Here they are again.").
import { FALLBACK } from './generatorRules';
import { isCompound } from './order';
import type { QuickItem } from './quick';
import { type SwapContext, optionKey, swapOptions } from './quickDeck';
import { swapPool, type Option } from './curation';
import { PATTERNS, patternOf, supports, requiresOf, type Pattern } from './swap';

/** The deck's close patterns: FALLBACK plus the ones that only make sense for a person choosing. */
export const DECK_NEAR: Readonly<Record<Pattern, readonly Pattern[]>> = {
  ...FALLBACK,
  glutes: ['hinge', 'lunge', 'squat'],
  'rear delt': ['horizontal pull', 'lateral delt'],
  'lateral delt': ['vertical push', 'rear delt'],
  biceps: ['vertical pull', 'horizontal pull'],
  triceps: ['horizontal push', 'vertical push'],
  'chest isolation': ['horizontal push'],
  calves: ['lunge', 'squat'],
};

/** The quiet line of the second pass. */
export const AGAIN_LINE = 'You have seen every option. Here they are again.';

export type DeckContext = SwapContext & {
  /** The sure primary muscles of an exercise (lib/muscles.ts primaryKeys); none: not sure. */
  primaryOf: (id: string) => readonly string[];
};

/** A slot's own primary muscles: its first exercise's, else the card's. */
const slotPrimary = (item: QuickItem, ctx: DeckContext): readonly string[] => {
  const own = ctx.primaryOf(item.slot);
  return own.length ? own : ctx.primaryOf(item.id);
};

/** Trains one of the slot's primary muscles as its own primary. */
const sharesPrimary = (id: string, slot: readonly string[], ctx: DeckContext): boolean => ctx.primaryOf(id).some((m) => slot.includes(m));

/**
 * The slot's fresh pool, best first: today's pool exactly (curation.ts swapPool: the same pattern, then
 * FALLBACK's close patterns of the same size), then what DECK1 adds, each only when it trains one of
 * the slot's own primary muscles as its primary: DECK_NEAR's other close patterns of the same size,
 * then the same primary muscles from any other pattern (never a bigger lift for a small slot). Each
 * option once, never one this slot already showed. Empty: nothing fresh left.
 */
export function deckPool(item: QuickItem, items: readonly QuickItem[], tried: readonly string[], ctx: DeckContext): Option[] {
  const keyOf = (id: string) => (ctx.nameOf ? optionKey(ctx.nameOf(id)) : ctx.data.sameAs(id));
  const out = swapPool(item, items, tried, ctx);
  const seen = new Set(out.map((o) => keyOf(o.id)));
  const pattern = patternOf(ctx.data, item.slot);
  const p = ctx.profile;
  const slotP = slotPrimary(item, ctx);
  if (!pattern || !p || !slotP.length) return out;
  const add = (id: string) => {
    if (seen.has(keyOf(id)) || !sharesPrimary(id, slotP, ctx)) return;
    seen.add(keyOf(id));
    out.push({ id, close: true });
  };
  const big = isCompound(p(item.slot));
  const near = DECK_NEAR[pattern];
  for (const other of near) for (const id of swapOptions(item, items, tried, ctx, other)) if (isCompound(p(id)) === big) add(id);
  // Accessory and variation moves: any other pattern, the same primary muscles, never a bigger lift.
  for (const other of PATTERNS) {
    if (other === pattern) continue;
    for (const id of swapOptions(item, items, tried, ctx, other)) if (big || !isCompound(p(id))) add(id);
  }
  return out;
}

/**
 * The second pass (C): the moves skipped on this slot in this visit (`skipped`, least recently skipped
 * first), as long as each still fits: not the card on top, not in another slot, not hidden or ruled
 * out (ctx.ok), the gear still there. Each option once.
 */
export function againPool(item: QuickItem, items: readonly QuickItem[], skipped: readonly string[], ctx: DeckContext): Option[] {
  const pattern = patternOf(ctx.data, item.slot);
  const keyOf = (id: string) => (ctx.nameOf ? optionKey(ctx.nameOf(id)) : ctx.data.sameAs(id));
  const taken = new Set([item.id, ...items.filter((x) => x !== item).map((x) => x.id)].flatMap((id) => [ctx.data.sameAs(id), keyOf(id)]));
  const out: Option[] = [];
  for (const id of skipped) {
    if (taken.has(ctx.data.sameAs(id)) || taken.has(keyOf(id)) || !ctx.ok(id)) continue;
    const r = requiresOf(ctx.data, id);
    if (r === null || !supports(r, ctx.gym)) continue;
    taken.add(keyOf(id));
    out.push({ id, close: patternOf(ctx.data, id) !== pattern });
  }
  return out;
}

/** What a left puts in next: the fresh pool, else the second pass (`again`). Empty: truly one option. */
export function slotOptions(item: QuickItem, items: readonly QuickItem[], skipped: readonly string[], ctx: DeckContext): { options: Option[]; again: boolean } {
  const fresh = deckPool(item, items, [...skipped, item.id], ctx);
  if (fresh.length) return { options: fresh, again: false };
  const again = againPool(item, items, skipped, ctx);
  return { options: again, again: again.length > 0 };
}

/** A left on `id`: it becomes the most recently skipped (moved to the end, never twice). */
export const skip = (skipped: readonly string[], id: string): string[] => [...skipped.filter((x) => x !== id), id];
