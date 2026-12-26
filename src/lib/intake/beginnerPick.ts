// What a brand new lifter may be offered on the plan reveal (the owner's decision 9, Dec 20, and its
// follow up of Dec 26): a curated plan made for beginners, within SPEC 7.3's sets, for the kind of
// place they said, close to the time they gave. Anything else: the generator builds "Your plan" there.
// Only the offer: every plan stays on the Plan tab, and one they chose themselves is never touched.
// Every rule here lets any other experience through unchanged.
import type { EquipmentId, GymType } from '../../db/types';
import { CARDIO_MACHINES } from '../cardio';
import { itemTarget, type Plan } from '../plans';
import { GYM_TYPE_OF, type IntakeAnswers } from './funnel';
import { equipmentOf } from './planFit';

/** SPEC 7.3: a brand new lifter does 2 to 3 working sets of an exercise. */
export const NEW_LIFTER_MAX_SETS = 3;

/** The most working sets the plan asks of one exercise in any week (warm ups, holds and timed rounds aside). */
export function mostWorkingSets(plan: Plan): number {
  let most = 0;
  for (const day of plan.days) {
    for (const block of day.blocks) {
      if (block.warmup) continue;
      for (const it of block.items) {
        for (let w = 0; w < Math.max(1, it.weeks?.length ?? 0); w++) {
          const t = itemTarget(block, it, w);
          if (t.reps !== undefined && !t.rounds) most = Math.max(most, t.sets);
        }
      }
    }
  }
  return most;
}

/** Made for beginners (never one that "expects some experience") and never more sets than SPEC 7.3 gives them. */
export const offeredTo = (plan: Plan, a: Pick<IntakeAnswers, 'experience'>): boolean =>
  a.experience !== 'new' || (plan.level === 'beginner' && mostWorkingSets(plan) <= NEW_LIFTER_MAX_SETS);

/** Gear with nothing to lift: a room with only these is a no equipment room to a lifting plan. */
const NOT_LIFTING: ReadonlySet<EquipmentId> = new Set<EquipmentId>([...CARDIO_MACHINES, 'jump_rope', 'yoga_mat']);

/**
 * The plan is made for the kind of place they said (a redo at a gym that does not say its place: the kind
 * its kit was given for). A no equipment plan also suits any place with nothing to lift, never one with gear.
 */
export function forThisPlace(plan: Pick<Plan, 'gymType'>, a: IntakeAnswers): boolean {
  const said = a.place ?? a.equipmentFor;
  const kind: GymType | undefined = said && GYM_TYPE_OF[said];
  if (plan.gymType === kind) return true;
  return plan.gymType === 'none' && equipmentOf(a).every((id) => NOT_LIFTING.has(id));
}

/** Within a quarter of the time asked either way: SPEC names no number, so this is the reveal's own "well over" line. 75+ has no upper end. */
const NEAR_SHARE = 0.25;
export function nearMinutes(avg: number, asked: number | undefined): boolean {
  if (asked === undefined) return true;
  return avg >= asked * (1 - NEAR_SHARE) && (asked >= 75 || avg <= asked * (1 + NEAR_SHARE));
}

/** What a curated plan must also be to stand as "Your plan" for a brand new lifter; `avg` is its average day. */
export const beginnerMatch = (plan: Plan, a: IntakeAnswers, avg: number): boolean =>
  a.experience !== 'new' || (offeredTo(plan, a) && forThisPlace(plan, a) && nearMinutes(avg, a.minutes));
