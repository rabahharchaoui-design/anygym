// PLAN Q4/Q5 (open bug Dec 12, tests/codex-tfa-quick-remove-swap-undo.spec.ts): Undo of a Remove puts
// back only the exercise that was removed, at its place, exactly as it was (its sets, reps, rest and
// pair or circuit), and keeps every decision made since (swaps, keeps, the order, added exercises,
// the gear, the finisher). Never the deck as it was before the Remove. Pure.
import type { PlanPart, QuickItem } from './quick';
import { regroup } from './quickDeck';

const indexOfSlot = (list: readonly QuickItem[], slot: string) => list.findIndex((it) => it.slot === slot);

/** The first and last index of the group block around `i` (a single is its own block). */
function blockAround(list: readonly QuickItem[], i: number): [number, number] {
  const g = list[i]?.group;
  if (g === undefined) return [i, i];
  let a = i;
  let b = i;
  while (a > 0 && list[a - 1]!.group === g) a--;
  while (b < list.length - 1 && list[b + 1]!.group === g) b++;
  return [a, b];
}

/**
 * The removed exercise's group mates (by slot) still in `now`, when they can take it back as it was:
 * a pair left as one single, a circuit left as a smaller group of only them, or a circuit that joined
 * another (they leave it again with their own rounds and rest). Null: it comes back as a single.
 */
function mates(before: readonly QuickItem[], at: number, now: readonly QuickItem[]): QuickItem[] | null {
  const gone = before[at]!;
  if (gone.group === undefined) return null;
  const slots = before.filter((it, i) => i !== at && it.group === gone.group).map((it) => it.slot);
  const where = slots.map((s) => indexOfSlot(now, s)).filter((i) => i >= 0).sort((a, b) => a - b);
  if (!where.length) return null;
  // Next to each other in the list as it is now (a reorder moves a group as one block).
  if (where.some((i, k) => k > 0 && i !== where[k - 1]! + 1)) return null;
  const groups = new Set(where.map((i) => now[i]!.group));
  if (groups.size !== 1) return null;
  const g = [...groups][0];
  if (g === undefined && where.length > 1) return null;
  return where.map((i) => now[i]!);
}

/**
 * `before[at]` (removed since) back into `now`: with its group mates when they can take it back,
 * else as a single after the move that came before it (else before the move that came after it).
 * Returns the list and the restored exercise's place; an exercise already back is left as it is.
 */
export function restoreItem(before: readonly QuickItem[], at: number, now: readonly QuickItem[]): { items: QuickItem[]; at: number } {
  const gone = before[at];
  if (!gone) return { items: [...now], at: now.length };
  const there = now.findIndex((it) => it.slot === gone.slot && it.id === gone.id);
  if (there >= 0) return { items: [...now], at: there };
  const group = mates(before, at, now);
  if (group) {
    const first = now.indexOf(group[0]!);
    const merged = group[0]!.group !== undefined && now.filter((it) => it.group === group[0]!.group).length > group.length;
    const fresh = Math.max(-1, ...now.map((it) => it.group ?? -1)) + 1;
    const own = new Map(before.map((it) => [it.slot, it]));
    // Their order as before the Remove; joined into another circuit: their own rounds and rest again.
    const block = before
      .filter((it) => it === gone || group.some((m) => m.slot === it.slot))
      .map((it) => {
        if (it === gone) return { ...gone, group: fresh };
        const m = group.find((x) => x.slot === it.slot)!;
        const was = own.get(it.slot)!;
        return merged ? { ...m, group: fresh, sets: was.sets, restSec: was.restSec } : { ...m, group: fresh };
      });
    const rest = now.filter((it) => !group.includes(it));
    // A group that joined another circuit sits at its start or its end (dropItem): it leaves on that side.
    const [from, to] = blockAround(now, first);
    const place = merged && first !== from ? to + 1 - group.length : first;
    const items = regroup([...rest.slice(0, place), ...block, ...rest.slice(place)]);
    return { items, at: indexOfSlot(items, gone.slot) };
  }
  const single: QuickItem = { ...gone };
  delete single.group;
  let place = now.length;
  const prev = before.slice(0, at).reverse().find((it) => indexOfSlot(now, it.slot) >= 0);
  const next = before.slice(at + 1).find((it) => indexOfSlot(now, it.slot) >= 0);
  if (prev) place = blockAround(now, indexOfSlot(now, prev.slot))[1] + 1;
  else if (next) place = blockAround(now, indexOfSlot(now, next.slot))[0];
  const items = regroup([...now.slice(0, place), single, ...now.slice(place)]);
  return { items, at: place };
}

/** The removed exercise's slot back in a plan part's trim (dropSlot taken back), the rest as it is now. */
export function undropSlot(part: PlanPart, slot: string, was: PlanPart): PlanPart {
  if (!part.trim || was.trim?.drop.includes(slot)) return part;
  const drop = part.trim.drop.filter((s) => s !== slot);
  const { drop: _d, sets, ...more } = part.trim;
  void _d;
  // dropSlot made a trim from nothing: with nothing else in it, there is no trim again.
  if (!was.trim && !drop.length && !Object.keys(sets).length && !Object.keys(more).length) return { ...part, trim: null };
  return { ...part, trim: { ...part.trim, drop } };
}

/** One removed id taken off the deck's `removed` list (the same origin may be there twice). */
export function unremove(removed: readonly string[], origin: string): string[] {
  const i = removed.lastIndexOf(origin);
  return i === -1 ? [...removed] : [...removed.slice(0, i), ...removed.slice(i + 1)];
}
