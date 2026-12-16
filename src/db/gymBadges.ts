// The three PLAN 5.3 badges a finished workout earns (lib/badges/gymRules.ts), from saved data: the
// gym's preset (Gym.type 'hotel'), each workout's day of the active plan, and a sure set of two
// plates at the set's own gym. Loaded by db/finishEarned.ts only when a workout is saved or its finish
// screen opens, so none of it is in the app's first download. Storing is db/badges.ts (never twice).
import { catalogBarOf, catalogLoadOf } from '../data/catalogLoad';
import { familyDayIndex } from '../data/planFamily';
import { planById } from '../data/plans';
import type { BadgeId } from '../lib/badges/catalog';
import { gymBadgesEarned, twoPlateSet, type GymFact } from '../lib/badges/gymRules';
import { countsForPlan } from '../lib/finishPlan';
import type { WorkoutFact } from '../lib/streak';
import type { AnyGymDB } from './schema';
import type { WorkoutSet } from './types';

/** The gym badges workout `sessionId` qualifies for, given every workout's facts (finishEarned badgeContext). */
export async function gymBadges(sessionId: string, facts: readonly WorkoutFact[], db: AnyGymDB): Promise<BadgeId[]> {
  const [sessions, gyms, state, own] = await Promise.all([db.sessions.toArray(), db.gyms.toArray(), db.planState.get('active'), db.sets.where('sessionId').equals(sessionId).toArray()]);
  const plan = planById(state?.planId);
  const gymOf = new Map(gyms.map((g) => [g.id, g]));
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const twoPlates = (gymId: string, sets: readonly WorkoutSet[]) =>
    sets.some((x) => {
      const unit = gymOf.get(x.gymId ?? gymId)?.unit;
      return !!unit && twoPlateSet({ ...x, catalogLoad: catalogLoadOf(x.exerciseId), catalogBar: catalogBarOf(x.exerciseId) }, unit);
    });
  const enrich = (f: WorkoutFact): GymFact => {
    const s = byId.get(f.id);
    if (!s) return f;
    const day = plan && countsForPlan(s) ? familyDayIndex(plan, s.planId, s.dayId) : -1;
    return {
      ...f,
      ...(gymOf.get(s.gymId)?.type === 'hotel' ? { hotel: true as const } : {}),
      ...(day >= 0 ? { planDay: day } : {}),
      ...(f.id === sessionId && twoPlates(s.gymId, own) ? { twoPlates: true as const } : {}),
    };
  };
  const all = facts.map(enrich);
  const me = all.find((f) => f.id === sessionId);
  return me ? gymBadgesEarned(me, all, plan ? { daysPerWeek: plan.daysPerWeek, days: plan.days.length } : undefined) : [];
}
