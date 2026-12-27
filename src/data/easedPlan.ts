// The reveal's last resort over the committed data (SPEC 15, lib/intake/easePlan.ts): the shipped plan that
// fits this person's gym and answers best, made around the joints they asked to go easy on
// and the exercises they never want.
import type { IntakeAnswers } from '../lib/intake/funnel';
import { easePlan, type Eased } from '../lib/intake/easePlan';
import { gymKitOf, planFit } from '../lib/intake/planFit';
import { pickPlan } from '../lib/intake/planPick';
import type { Plan } from '../lib/plans';
import { catalogLevelOf } from './catalogLevel';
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
  const deps = { data: SWAP_DATA, gym: gymKitOf(a), easyOn: a.easyOn!, never: a.never, skilled: a.experience === '3y', level: catalogLevelOf, profile: profileFor, name: (id: string) => exerciseNameOf(id) ?? id, eachSide: countsEachSide };
  for (const base of [pick.plan, ...pick.others]) {
    const made = easePlan(base, deps);
    const plan = made && definitionPlan(made.raw);
    if (made && plan && planFit(SWAP_DATA, plan, a, rule).fits) return { plan, ...made };
  }
  return null;
}
