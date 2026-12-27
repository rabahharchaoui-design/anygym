// The reveal's last resort over the committed data (SPEC 15, lib/intake/easePlan.ts): the shipped plan that
// fits this person's gym and answers best, made around the joints they asked to go easy on
// and the exercises they never want.
import type { IntakeAnswers } from '../lib/intake/funnel';
import { easePlan, type Eased } from '../lib/intake/easePlan';
import { gymKitOf, planFit } from '../lib/intake/planFit';
import { pickPlan } from '../lib/intake/planPick';
import type { Plan } from '../lib/plans';
import { exerciseNameOf } from './importMatch';
import { easyRule, profileFor } from './order';
import { countsEachSide, SWAP_DATA } from './patterns';
import { definitionPlan, PLANS } from './plans';

export type EasedPick = { plan: Plan; raw: Record<string, unknown>; eased: Eased };

/** Asked only when no shipped plan fits as it is and the generator cannot build a week here. */
export function easedPick(a: IntakeAnswers): EasedPick | null {
  const rule = easyRule(a.easyOn);
  if (!rule) return null;
  const pick = pickPlan(PLANS, SWAP_DATA, a);
  if (pick.kind !== 'plan') return null;
  const deps = { data: SWAP_DATA, gym: gymKitOf(a), easyOn: a.easyOn!, skilled: a.experience === '3y', profile: profileFor, name: (id: string) => exerciseNameOf(id) ?? id, eachSide: countsEachSide };
  // The never list too, as in a plan the generator builds. Only when that leaves a day with nothing are the
  // joints alone kept to, and the reveal says "Exercises to avoid aren't built in yet" (planPick.ts).
  for (const never of a.never?.length ? [a.never, undefined] : [undefined])
    for (const base of [pick.plan, ...pick.others]) {
      const made = easePlan(base, { ...deps, never });
      const plan = made && definitionPlan(made.raw);
      if (made && plan && planFit(SWAP_DATA, plan, a, rule).fits) return { plan, ...made };
    }
  return null;
}
