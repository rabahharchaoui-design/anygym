// One card: the slots filled the plan generator's way, grouped the style's way, fitted to the minutes.
import { generateDay } from '../generator';
import { neverRule } from '../neverList';
import { isCompound } from '../order';
import { quickMinutes, SLACK } from './estimate';
import type { Built, BuildDeps, BuildSpec, Work } from './buildTypes';
import { groupUp, hangsBodyweight, minutesOfWork, restMovable, unitsOf } from './layout';
import { allowedBy, missingNeeds, needTries } from './needs';
import { heavyLift, structureCounts } from './styleHelpers';
import type { GroupedItem } from './types';

export const optionWord = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\b(machine|angled|lever|leverage)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function buildCard(spec: BuildSpec, deps: BuildDeps, budget: number): Built | null {
  // The never list goes by exercise here, before `sameAs` below goes by name.
  const never = neverRule(deps.data, spec.input.never);
  const usable = (id: string) => !never(id) && deps.usable(id) && (!spec.only || spec.only(deps.profile(id), deps.requires(id)));
  // 3.5b round 4: one option once ("Leg Press" and "Machine Leg Press" are one leg press at a gym).
  const sameAs = (id: string) => optionWord(deps.name(id));
  const gen = { ...deps, usable, data: { ...deps.data, sameAs } };
  const generate = (slots = spec.slots) => generateDay({ ...spec.input, minutes: undefined }, gen, { name: spec.name, slots, want: spec.want });
  let r = generate();
  // At most `maxHeavy` heavy lifts: the ones filling the earliest slots stay (a "squat first" circuit
  // keeps its squat) and every other heavy lift is out, so the other slots refill with lighter moves.
  // Leaving out only the extras one by one gave up after a few tries when a slot had many heavy
  // options (every squat and deadlift variant), and a card kept two heavy lifts (SPEC 22 rules 5 and 6:
  // the heaviest lift is never paired and keeps its full rest, so a second one eats a circuit's time).
  if (r.ok && spec.maxHeavy !== undefined) {
    const heavy = (id: string) => heavyLift(deps.profile(id), deps.requires(id));
    const slotOf = (p: string) => {
      const i = spec.slots.findIndex((sl) => sl.pattern === p);
      return i === -1 ? spec.slots.length : i;
    };
    const lead = r.items.filter((it) => heavy(it.id)).sort((a, b) => slotOf(a.pattern) - slotOf(b.pattern));
    const kept = new Set(lead.slice(0, spec.maxHeavy).map((it) => it.id));
    if (r.items.some((it) => heavy(it.id) && !kept.has(it.id))) {
      const gone = gen.usable;
      gen.usable = (id) => gone(id) && (kept.has(id) || !heavy(id));
      r = generate();
    }
  }
  // The areas the card's name needs stay in reach of the move count (needs.ts): a missing one's slots
  // are tried up front in turn (then with its patterns held to its kind), and a try is taken only
  // when it leaves fewer needs missing. A card that has them all is never rebuilt.
  const missing = (items: readonly { id: string }[]) => missingNeeds(spec.needs ?? [], items.map((it) => deps.profile(it.id))).length;
  for (let guard = 0; r.ok && spec.needs && guard < spec.needs.length; guard++) {
    const now = r;
    let better: typeof r | null = null;
    for (const t of needTries(spec.slots, spec.needs, now.items.map((it) => deps.profile(it.id)))) {
      const plain = gen.usable;
      gen.usable = (id) => plain(id) && allowedBy(t.strict, deps.profile(id));
      const again = generate(t.slots);
      gen.usable = plain;
      if (again.ok && missing(again.items) < missing(now.items)) {
        better = again;
        break;
      }
    }
    if (!better) break;
    r = better;
  }
  if (!r.ok) return null;
  let items: Work[] = r.items.map((it) => {
    const profile = deps.profile(it.id);
    // A heavy lift keeps its prescribed rest always (SPEC 22 rule 6); other compounds keep theirs outside circuits.
    const heavy = heavyLift(profile, deps.requires(it.id));
    const w: Work = { ...it, profile, heavy, keepRest: heavy || (isCompound(profile) && spec.shape !== 'circuit' && spec.shape !== 'tri') };
    if (spec.reps && w.reps) w.reps = isCompound(profile) ? [...spec.reps.compound] : [...spec.reps.other];
    // 3.5b round 4 (B4): a bodyweight pull up is a reachable 5 to 8 reps, never 8 to 12 (or a pulldown: quick.ts).
    if (w.reps && hangsBodyweight(deps.requires(it.id))) w.reps = [5, 8];
    if (spec.sets !== undefined) w.sets = spec.sets;
    w.sets = Math.min(w.sets, spec.maxSets);
    if (!w.keepRest) w.restSec = spec.rest.single;
    return w;
  });
  items = groupUp(items, spec.shape, spec);
  // A card never says more than the minutes picked ("~17 min" on the 15 chip reads wrong).
  const over = () => minutesOfWork(items, deps) > budget;
  const fits = (fn: () => void): boolean => {
    const before = items.map((it) => ({ ...it }));
    fn();
    if (over()) {
      items = before;
      return false;
    }
    return true;
  };

  // Long: tighter rest, then fewer sets (small moves first), then the last moves go.
  for (let guard = 0; over() && guard < 200; guard++) {
    const units = unitsOf(items);
    const rest = units.filter((u) => restMovable(u) && u[0]!.restSec - 15 >= spec.rest.floor);
    if (rest.length) {
      for (const u of rest) for (const it of u) it.restSec -= 15;
      continue;
    }
    const cut = [...units].reverse().filter((u) => u[0]!.sets > 2).sort((a, b) => Number(isCompound(a[0]!.profile)) - Number(isCompound(b[0]!.profile)) || b[0]!.sets - a[0]!.sets)[0];
    if (cut) {
      for (const it of cut) it.sets--;
      continue;
    }
    if (items.length <= 3) break;
    // 3.5b round 2: one heavy lift is plenty for a short workout: a second one goes before any light
    // move (its long rest would cost two light moves that pair up).
    const heavy = items.filter((x) => x.heavy);
    const out = heavy.length > 1 ? heavy[heavy.length - 1]! : items[items.length - 1]!;
    items = groupUp(items.filter((x) => x !== out), spec.shape, spec);
  }
  if (over()) return null;

  // Short: one more set or round where it still fits, then a little more rest.
  for (let guard = 0; minutesOfWork(items, deps) < budget - SLACK && guard < 200; guard++) {
    const units = unitsOf(items);
    let grew = false;
    for (const u of units) {
      if (u[0]!.sets >= spec.maxSets) continue;
      if (fits(() => unitsOf(items).find((x) => x[0]!.id === u[0]!.id)!.forEach((it) => it.sets++))) {
        grew = true;
        break;
      }
    }
    if (grew) continue;
    for (const u of units) {
      if (!restMovable(u) || u[0]!.restSec + 15 > spec.rest.cap) continue;
      if (fits(() => unitsOf(items).find((x) => x[0]!.id === u[0]!.id)!.forEach((it) => (it.restSec += 15)))) {
        grew = true;
        break;
      }
    }
    if (!grew) break;
  }

  // Groups numbered in order; a group of one is a single.
  const sizes = structureCounts(items);
  const renumber = new Map<number, number>();
  const out: GroupedItem[] = items.map((w) => {
    const { profile: _p, keepRest: _k, heavy: _h, ...it } = w;
    void _p;
    void _k;
    void _h;
    if (it.group === undefined || (sizes.get(it.group) ?? 0) < 2) {
      delete it.group;
      return it;
    }
    if (!renumber.has(it.group)) renumber.set(it.group, renumber.size);
    it.group = renumber.get(it.group)!;
    return it;
  });
  const minutes = quickMinutes(out.map((it) => ({ ...it, name: deps.name(it.id) })));
  if (minutes >= budget - SLACK) return { items: out, minutes };
  return { items: out, minutes, short: r.items.length < spec.want ? 'moves' : 'caps' };
}
