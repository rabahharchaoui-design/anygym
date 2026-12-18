// PLAN DECK1 step 0: how deep each slot of a Quick curate deck is. For four kinds of gym and every
// Quick target deck (pull, push, legs, full body, chest, back, abs), it swipes left on one slot again
// and again, exactly as the deck does (useDeck: the slot's pool with every move it already showed
// left out, the first of it goes in), and counts the distinct moves the slot offers before the end
// line. DECK_DEPTH_OUT=<file> writes the table as markdown.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { SWAP_DATA, countsEachSide } from '../../data/patterns';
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

export type DepthRow = { gym: string; deck: TrainTargetId; slot: string; pattern: string; distinct: number };

export function depthRows(): DepthRow[] {
  const rows: DepthRow[] = [];
  for (const [gymName, gym] of GYMS)
    for (const deck of DECKS) {
      const r = buildTarget({ id: deck, builds: deck }, { base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: MINUTES, recent: [] }, QUICK_DEPS);
      if (!r.ok) {
        rows.push({ gym: gymName, deck, slot: '(not available here)', pattern: '', distinct: 0 });
        continue;
      }
      r.concept.items.forEach((it, i) => rows.push({ gym: gymName, deck, slot: it.name, pattern: patternOf(SWAP_DATA, it.slot) ?? 'none', distinct: depth(r.concept.items, i, gym) }));
    }
  return rows;
}

export function depthTable(rows: readonly DepthRow[]): string {
  const out = ['| Gym | Deck | Slot (first card) | Pattern | Distinct moves |', '| --- | --- | --- | --- | ---: |'];
  for (const r of rows) out.push(`| ${r.gym} | ${r.deck} | ${r.slot} | ${r.pattern} | ${r.distinct} |`);
  return out.join('\n');
}

describe('DECK1 step 0: depth of every slot', () => {
  it('measures every gym, deck and slot (DECK_DEPTH_OUT writes the table)', () => {
    const rows = depthRows();
    expect(rows.length).toBeGreaterThan(0);
    const out = process.env.DECK_DEPTH_OUT;
    if (out) writeFileSync(out, `${depthTable(rows)}\n`);
  }, 120_000);
});
