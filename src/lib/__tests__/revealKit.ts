// What the plan reveal gives a person, for the tests of Go easy on (knees-19, eased-plan-19).
import { generate } from '../../data/generator';
import { easedPick } from '../../data/easedPlan';
import { easyRule } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { definitionPlan, PLANS } from '../../data/plans';
import { EQUIPMENT_IDS } from '../../db/types';
import { adaptDay } from '../adaptDay';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { EASY_ON, PLACES } from '../intake/options';
import { gymKitOf } from '../intake/planFit';
import { explainPick, pickPlan } from '../intake/planPick';
import { generatorInputOf } from '../intake/yourPlan';
import { dayWorkout } from '../planWorkout';

/** What each day of a shipped plan really is at this person's gym. */
export const movesOf = (plan: (typeof PLANS)[number], a: IntakeAnswers, r: (id: string) => boolean) =>
  plan.days.flatMap((_, i) => {
    const s = adaptDay(SWAP_DATA, dayWorkout(plan, i), gymKitOf(a), {}, r);
    return s.exerciseIds.filter((id) => !s.swaps.some((x) => x.noFit && x.current === id));
  });

/** What the reveal gives: a shipped plan that fits as it is or one built, else a shipped one made around the joints. */
export const revealOf = (a: IntakeAnswers) => {
  const built = generate(generatorInputOf(a));
  const pick = pickPlan(PLANS, SWAP_DATA, a, easyRule(a.easyOn));
  if (pick.kind === 'plan' && explainPick(pick.plan, a, pick.fit.swapped, pick.fit.noFit.length).check) return { how: 'shipped', plan: pick.plan };
  if (built.ok) return { how: 'built', plan: definitionPlan(built.plan)! };
  if (pick.kind === 'plan') return { how: 'shipped', plan: pick.plan };
  const eased = easedPick(a);
  return eased && { how: 'eased', ...eased };
};
export const JOINTS = EASY_ON.map((e) => e.id).filter((j) => j !== 'none');
/** Every place as its own kit and as an empty room, and home rooms with one kind of gear. */
export const ROOMS: Array<Pick<IntakeAnswers, 'place' | 'equipment' | 'dumbbellRange'>> = [
  ...PLACES.flatMap(({ id: place }) => [{ place, equipment: presetEquipment(place) }, { place, equipment: [] }]),
  ...EQUIPMENT_IDS.map((id) => ({ place: 'home' as const, equipment: [id], ...(id === 'dumbbells' ? { dumbbellRange: { min: 5, max: 50, step: 5 } } : {}) })),
];

/** Every move a plan's own definition names. */
export const idsOf = (plan: (typeof PLANS)[number]) => plan.days.flatMap((d) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)));
