// Whether a built Quick workout's lead is lighter than what the gym has for its target: a bodyweight
// or small move leads while a heavier big lift for the same target is here (it did not fit the time,
// or the card was built with no heavy lift). Then no note may call a move the day's main lift
// (CoachFact.main: "the biggest lift goes first", "a big lift"). Pure.
import { kindOf } from './generator/pick';
import { AREA_RULES, FALLBACK_RULES, isCompound } from './order';
import type { QuickDeps, QuickInput, QuickItem } from './quick';
import type { TrainTargetId } from './quickCards';
import { sureGear } from './quickDeck';
import { neverRule } from './neverList';
import { withNotes } from './quickNotes';
import { STYLES } from './quickStyles';
import { requiresOf, workoutIdOf, type Pattern } from './swap';

const AREA: Partial<Record<TrainTargetId, { main: readonly Pattern[]; angle: readonly Pattern[] }>> = {
  chest: AREA_RULES.chest,
  back: AREA_RULES.back,
  legs: AREA_RULES.legs,
  push: FALLBACK_RULES.chest.rule,
  pull: FALLBACK_RULES.back.rule,
};

const patternsOf = (target: TrainTargetId): readonly Pattern[] => {
  if (target === 'full') return [...new Set(STYLES.circuit.variants.flatMap((v) => v.slots.map((s) => s.pattern)))];
  const rule = AREA[target];
  return rule ? [...rule.main, ...rule.angle] : [];
};

/** The lead is a bodyweight or small move while a heavier big lift for the target is at this gym (for this person: `deps` from quickDepsFor). */
export function leadIsLighter(target: TrainTargetId, items: readonly QuickItem[], input: QuickInput, deps: QuickDeps): boolean {
  const lead = items.find((it) => deps.profile(it.id).role === 'lift');
  if (!lead) return false;
  const p = deps.profile(lead.id);
  const requires = requiresOf(deps.data, lead.id);
  if (isCompound(p) && !(requires && kindOf(requires) === 'body')) return false;
  const never = neverRule(deps.data, input.base.never);
  return patternsOf(target).some((pattern) =>
    deps.data.patterns[pattern].candidates.some((c) => {
      const id = workoutIdOf(c);
      const q = deps.profile(id);
      return !c.timed && q.role === 'lift' && isCompound(q) && q.load > p.load && deps.usable(id) && sureGear(deps.data, id, input.base.gym) && !never(id);
    }),
  );
}

/** The items again with notes that never call a move the main lift. */
export const lighterNotes = (items: readonly QuickItem[], deps: QuickDeps): QuickItem[] => withNotes(items.map((it) => ({ ...it, lighter: true as const })), deps);
