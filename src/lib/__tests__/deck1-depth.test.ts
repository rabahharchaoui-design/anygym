// PLAN DECK1 step 0: how deep each slot of a Quick curate deck is. For four kinds of gym and every
// Quick target deck (pull, push, legs, full body, chest, back, abs), it swipes left on one slot again
// and again, exactly as the deck does (useDeck: the slot's pool with every move it already showed
// left out, the first of it goes in), and counts the distinct moves the slot offers before the end
// line. DECK_DEPTH_OUT=<file> writes the table as markdown.
// After DECK1 (B, C): DECK_DEPTH_AFTER_OUT=<file> writes before and after side by side: after is the
// deck's own pool (lib/deckPool.ts slotOptions over DECK_SWAP_DATA with the usable candidates set),
// counting the distinct fresh moves before the second pass starts.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS, deckPrimaryOf } from '../../data/quick';
import { DECK_SWAP_DATA, SWAP_DATA, countsEachSide } from '../../data/patterns';
import { loadCandidateFile, setDeckCandidates } from '../../data/candidateGate';
import catalogFile from '../../../data/catalog.json';
import precheckFile from '../../../data/candidate-precheck.json';
import { candidateVerdicts, deckCandidateIds, type CatalogMove } from '../candidates/usable';
import { parsePrecheck } from '../candidates/fastReview';
import { skip, slotOptions, type DeckContext } from '../deckPool';
import { equipmentPreset } from '../../db/gyms';
import { presetEquipment, GYM_TYPE_OF } from '../intake/funnel';
import type { GymKit } from '../picker';
import { swapItem, swapPool, type QuickItem, type SwapContext } from '../quick';
import { buildTarget } from '../quickTargets';
import type { TrainTargetId } from '../quickCards';
import { patternOf } from '../swap';

export const GYMS: ReadonlyArray<[string, GymKit]> = [
  ['Full gym', { equipment: presetEquipment('full'), dumbbellRange: equipmentPreset(GYM_TYPE_OF.full, 'lb').dumbbellRange }],
  ['Hotel gym', { equipment: presetEquipment('hotel'), dumbbellRange: equipmentPreset(GYM_TYPE_OF.hotel, 'lb').dumbbellRange }],
  ['Home (dumbbells and bench)', { equipment: ['dumbbells', 'flat_bench', 'adjustable_bench'], dumbbellRange: { min: 5, max: 50, step: 5 } }],
  ['No equipment', { equipment: [], dumbbellRange: null }],
];
export const DECKS: readonly TrainTargetId[] = ['pull', 'push', 'legs', 'full', 'chest', 'back', 'abs'];
const MINUTES = 60;
const MAX_LEFTS = 200;

/** After: the distinct fresh moves one slot offers before the second pass, and whether a second pass comes. */
function depthAfter(items0: readonly QuickItem[], at: number, gym: GymKit): { distinct: number; again: boolean } {
  let items = [...items0];
  let skipped: string[] = [];
  const shown = new Set([items[at]!.id]);
  const ctx: DeckContext = { data: DECK_SWAP_DATA, gym, ok: () => true, profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name, primaryOf: deckPrimaryOf };
  for (let i = 0; i < MAX_LEFTS; i++) {
    const item = items[at]!;
    const next = slotOptions(item, items, skipped, ctx);
    if (next.again || !next.options[0]) return { distinct: shown.size, again: next.again };
    const to = next.options[0];
    skipped = skip(skipped, item.id);
    items = items.map((it, j) => (j === at ? swapItem(item, to.id, QUICK_DEPS.name(to.id), countsEachSide(to.id), undefined, false, to.close) : it));
    shown.add(to.id);
  }
  return { distinct: shown.size, again: false };
}

/** The distinct moves one slot offers before the end line, swiping left on it only. */
function depth(items0: readonly QuickItem[], at: number, gym: GymKit): number {
  let items = [...items0];
  const slot = items[at]!.slot;
  const tried: string[] = [];
  const shown = new Set([items[at]!.id]);
  const ctx: SwapContext = { data: SWAP_DATA, gym, ok: () => true, profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name };
  for (let i = 0; i < MAX_LEFTS; i++) {
    const item = items[at]!;
    const to = swapPool(item, items, [...tried, item.id], ctx)[0];
    if (!to) break;
    tried.push(item.id);
    items = items.map((it, j) => (j === at ? swapItem(item, to.id, QUICK_DEPS.name(to.id), countsEachSide(to.id), undefined, false, to.close) : it));
    shown.add(to.id);
  }
  void slot;
  return shown.size;
}

export type DepthRow = { gym: string; deck: TrainTargetId; slot: string; pattern: string; distinct: number; after?: number; again?: boolean };

export function depthRows(after = false): DepthRow[] {
  const rows: DepthRow[] = [];
  for (const [gymName, gym] of GYMS)
    for (const deck of DECKS) {
      const r = buildTarget({ id: deck, builds: deck }, { base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: MINUTES, recent: [] }, QUICK_DEPS);
      if (!r.ok) {
        rows.push({ gym: gymName, deck, slot: '(not available here)', pattern: '', distinct: 0 });
        continue;
      }
      r.concept.items.forEach((it, i) => {
        const row: DepthRow = { gym: gymName, deck, slot: it.name, pattern: patternOf(SWAP_DATA, it.slot) ?? 'none', distinct: depth(r.concept.items, i, gym) };
        if (after) {
          const a = depthAfter(r.concept.items, i, gym);
          row.after = a.distinct;
          row.again = a.again;
        }
        rows.push(row);
      });
    }
  return rows;
}

export function depthTable(rows: readonly DepthRow[]): string {
  const out = ['| Gym | Deck | Slot (first card) | Pattern | Distinct moves |', '| --- | --- | --- | --- | ---: |'];
  for (const r of rows) out.push(`| ${r.gym} | ${r.deck} | ${r.slot} | ${r.pattern} | ${r.distinct} |`);
  return out.join('\n');
}

export function afterTable(rows: readonly DepthRow[]): string {
  const out = ['| Gym | Deck | Slot (first card) | Pattern | Before | After | Then |', '| --- | --- | --- | --- | ---: | ---: | --- |'];
  for (const r of rows) out.push(`| ${r.gym} | ${r.deck} | ${r.slot} | ${r.pattern} | ${r.distinct} | ${r.after ?? ''} | ${r.slot.startsWith('(') ? '' : r.again ? 'second pass' : 'end line (one option)'} |`);
  return out.join('\n');
}

/** The usable candidates, as the deck sets them on a phone with no Review decisions. */
export async function setUsableCandidates(): Promise<number> {
  const file = await loadCandidateFile();
  const pre = parsePrecheck(precheckFile);
  const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
  const ids = deckCandidateIds(candidateVerdicts({ candidates: file.candidates, careful: new Map(pre.checkCarefully.map((id) => [id, pre.notes[id] ?? ''])), hasPhotos: () => true, catalog }), []);
  setDeckCandidates(ids);
  return ids.length;
}

describe('DECK1 step 0: depth of every slot', () => {
  it('measures every gym, deck and slot (DECK_DEPTH_OUT writes the table)', () => {
    const rows = depthRows();
    expect(rows.length).toBeGreaterThan(0);
    const out = process.env.DECK_DEPTH_OUT;
    if (out) writeFileSync(out, `${depthTable(rows)}\n`);
  }, 120_000);
  it('after DECK1: every slot at least as deep, and none ends while it has two options or more (DECK_DEPTH_AFTER_OUT writes the table)', async () => {
    expect(await setUsableCandidates()).toBeGreaterThan(0);
    const rows = depthRows(true);
    try {
      for (const r of rows) {
        if (r.after === undefined) continue;
        expect(r.after, `${r.gym} ${r.deck} ${r.slot}`).toBeGreaterThanOrEqual(r.distinct);
        if (r.after > 1) expect(r.again, `${r.gym} ${r.deck} ${r.slot}`).toBe(true);
      }
      const out = process.env.DECK_DEPTH_AFTER_OUT;
      if (out) writeFileSync(out, `${afterTable(rows)}\n`);
    } finally {
      setDeckCandidates([]);
    }
  }, 120_000);
});
