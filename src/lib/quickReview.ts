// PLAN Q5 (SPEC 20.3): Quick's review list under the deck, pure. The order the workout starts with
// (a superset or circuit always stays together, so a move never changes the minutes), an exercise
// added from the builder's own pool (its gates and prescription, never a duplicate), the abs finisher
// (only when this gym has sure core moves for it, else the plain reason) and the gear filter for this
// workout only (a subset of the gym's gear; what no longer fits is swapped, or left out and named).
import type { EquipmentId } from '../db/types';
import type { GymKit } from './picker';
import type { QuickItem } from './quick';
import { builtMinutes, type BuilderCard } from './quickBuilder';
import { dropItem, regroup, sureGear } from './quickDeck';
import { gearOf } from './quickShow';
import type { SwapData } from './swap';

// ---------------------------------------------------------------- order

/** The first and last index of the block holding `i`: its superset or circuit, or itself alone. */
export function blockOf(items: readonly QuickItem[], i: number): [number, number] {
  const g = items[i]?.group;
  if (g === undefined) return [i, i];
  let a = i;
  let b = i;
  while (a > 0 && items[a - 1]!.group === g) a--;
  while (b < items.length - 1 && items[b + 1]!.group === g) b++;
  return [a, b];
}

/**
 * One step up (-1) or down (+1) for the move at `i`. Inside its superset or circuit it changes place
 * with its partner; at the group's edge (or a single move) the whole block passes the next block, so
 * groups stay whole. Unchanged at the top or the bottom.
 */
export function moveBy(items: readonly QuickItem[], i: number, by: -1 | 1): QuickItem[] {
  const it = items[i];
  const near = items[i + by];
  if (!it || !near) return [...items];
  if (it.group !== undefined && near.group === it.group) {
    const out = [...items];
    [out[i], out[i + by]] = [near, it];
    return out;
  }
  const [a, b] = blockOf(items, i);
  const [na, nb] = blockOf(items, i + by);
  const mine = items.slice(a, b + 1);
  const theirs = items.slice(na, nb + 1);
  const out = by < 0 ? [...items.slice(0, na), ...mine, ...theirs, ...items.slice(b + 1)] : [...items.slice(0, a), ...theirs, ...mine, ...items.slice(nb + 1)];
  return regroup(out);
}

/** Whether `moveBy(items, i, by)` would change anything (Move up on the first row cannot). */
export const canMove = (items: readonly QuickItem[], i: number, by: -1 | 1): boolean => {
  const [a, b] = blockOf(items, i);
  const inGroup = items[i]?.group !== undefined && items[i + by]?.group === items[i]?.group;
  return inGroup || (by < 0 ? a > 0 : b < items.length - 1);
};

/** The deck after the list changed: the card that was on top stays on top (a finished deck stays finished). */
export function keepTop(before: readonly QuickItem[], index: number, after: readonly QuickItem[]): number {
  if (index >= before.length) return after.length;
  const top = before[index]!;
  const at = after.findIndex((it) => it.slot === top.slot && it.id === top.id);
  return at === -1 ? Math.min(index, after.length) : at;
}

// ---------------------------------------------------------------- add

/** The builder's pool (its gates and prescription) without the moves already in the list, same-as included. */
export function addable(pool: readonly BuilderCard[], items: readonly QuickItem[], sameAs: (id: string) => string): BuilderCard[] {
  const taken = new Set(items.map((it) => sameAs(it.id)));
  return pool.filter((c) => !taken.has(c.key) && !taken.has(sameAs(c.item.id)));
}

/** One more move at the end, as the pool prescribes it; never a second copy of a move in the list. */
export function addItem(items: readonly QuickItem[], card: BuilderCard, sameAs: (id: string) => string): QuickItem[] {
  if (items.some((it) => sameAs(it.id) === sameAs(card.item.id))) return [...items];
  const { group: _g, ...item } = card.item;
  void _g;
  return [...items, { ...item }];
}

// ---------------------------------------------------------------- abs finisher

/** SPEC 20.3: "a 5 minute Add abs finisher": two core moves of 2 sets each, as singles (they share the abs, never a pair). */
export const FINISHER_MOVES = 2;
export const FINISHER_SETS = 2;
/** The Abs target's rest for a single core move (quickTargets ABS_REST). */
export const FINISHER_REST = 45;

export const NO_FINISHER = 'Not enough core moves we can show you here for an abs finisher.';

/** `adds`: the minutes it adds to this list (the one estimate, after minus before). */
export type Finisher = { ok: true; items: QuickItem[]; adds: number } | { ok: false; words: string };

/** The finisher from the pool's core moves not already in the workout, or the plain reason there is none. */
export function absFinisher(pool: readonly BuilderCard[], items: readonly QuickItem[], sameAs: (id: string) => string): Finisher {
  const core = addable(pool, items, sameAs).filter((c) => c.item.pattern === 'core').slice(0, FINISHER_MOVES);
  if (core.length < FINISHER_MOVES) return { ok: false, words: NO_FINISHER };
  const moves = core.map((c) => {
    const { group: _g, ...item } = c.item;
    void _g;
    return { ...item, sets: Math.min(item.sets, FINISHER_SETS), restSec: FINISHER_REST };
  });
  return { ok: true, items: moves, adds: builtMinutes([...items, ...moves]) - builtMinutes(items) };
}

/** The one line when the finisher turns itself off (one of its moves left the list or no longer fits the gear). */
export const FINISHER_OFF = 'Abs finisher off: it no longer fits this workout.';

/** Whether a finisher that is on still holds every one of its moves (else it turns off and its other moves leave). */
export const finisherIntact = (items: readonly QuickItem[], ids: readonly string[]): boolean => ids.every((id) => items.some((it) => it.id === id));

/** The finisher's moves (by id) leave the list; the rest keeps its order and structure. */
export function withoutIds(items: readonly QuickItem[], ids: readonly string[]): QuickItem[] {
  const gone = new Set(ids);
  return regroup(items.filter((it) => !gone.has(it.id)));
}

// ---------------------------------------------------------------- gear filter

/** The gym's gear minus what was turned off for this workout (never more than the gym has). */
export const gearKit = (kit: GymKit, off: readonly EquipmentId[]): GymKit => ({ ...kit, equipment: kit.equipment.filter((e) => !off.includes(e)) });

/** The gear the filter offers: what the list uses at this gym and what was turned off, in the gym's own order (a switch never moves). */
export function gearChoices(items: readonly QuickItem[], data: SwapData, kit: GymKit, off: readonly EquipmentId[]): EquipmentId[] {
  const used = new Set<EquipmentId>([...gearOf(items.map((it) => it.id), data, gearKit(kit, off)), ...off]);
  return kit.equipment.filter((e) => used.has(e));
}

export type GearResult = { items: QuickItem[]; index: number; out: string[] };

/**
 * The list with gear turned off: a move from the top card on (not decided yet) that needs it is swapped
 * by `swap` (the deck's own same movement swap, at the filtered gear), else left out; one already kept
 * (above the top card, or added) that needs it is left out. `out` names every move left out, in order.
 */
export function applyGear(items: readonly QuickItem[], index: number, data: SwapData, kit: GymKit, swap: (item: QuickItem, items: readonly QuickItem[]) => QuickItem | null): GearResult {
  let list = [...items];
  let top = index;
  const out: string[] = [];
  for (let i = 0; i < list.length; ) {
    const it = list[i]!;
    if (sureGear(data, it.id, kit)) {
      i++;
      continue;
    }
    const next = i >= top ? swap(it, list) : null;
    if (next) {
      list = list.map((x, j) => (j === i ? next : x));
      i++;
      continue;
    }
    out.push(it.name);
    list = dropItem(list, i);
    if (i < top) top--;
  }
  return { items: list, index: Math.min(top, list.length), out };
}

/** The one line under the filter when moves were left out (null: nothing was). */
export function leftOutLine(names: readonly string[]): string | null {
  if (!names.length) return null;
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${list} ${names.length === 1 ? 'needs' : 'need'} gear you turned off, so ${names.length === 1 ? 'it is' : 'they are'} out.`;
}
