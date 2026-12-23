// What a finished plan day does to the plan (PLAN 2.0a). Pure: no Dexie, no React.
// Smart auto, no question on the finish screen: at least 60% of the day's working sets (warm ups,
// stretches and the finisher left out, see isWorkingEntry) moves the plan to the next day;
// less keeps the same day up next. Only a fully done day earns the tick; 60 to 99% leaves a
// partial ring on the day it moved on from.
import { advancePlan, type Plan, type PlanPosition } from './plans';
import { advanceRotation } from './plan/schedule';
import type { DayProgress } from './planWorkout';

/** Share of the day's working sets that moves the plan on. */
export const ADVANCE_SHARE = 0.6;

/** True when this much of the day moves the plan on (the unrounded share, never a shown percent). */
export const movesOn = (share: number): boolean => share >= ADVANCE_SHARE;

/** PLAN M19a: the quickStyle a Quick workout built from the plan's day ("Your plan", "Got N min?") stores. */
export const QUICK_PLAN_STYLE = 'plan';

/**
 * PLAN M19a: whether a workout counts for its plan's progress (moves Next up, marks its day done or
 * part done on the week strip, ends a fixed day). Only a plan day started as one does: a Quick workout
 * never does, also one built from the plan's day (it carries a quickStyle). Read from the saved
 * workout each time, so a Quick workout already in History never counts later either; nothing stored
 * is changed.
 * PLAN M19a2 (G's ruling): this is plan progress only. The weekly goal ring, the streak, the badges
 * and the totals count any finished workout, a Quick one built from a plan day included
 * (lib/streak countsAsWorkout, read by db/finishEarned.ts); they never call this.
 */
export const countsForPlan = (s: { planId?: string; dayId?: string; quickStyle?: string }): boolean => !!s.planId && !!s.dayId && s.quickStyle === undefined;

/**
 * The day kept up next by the 60% rule (the same day again after a part done finish), or undefined:
 * the next day has a share under 60% and no tick. The one place "kept" is decided.
 */
export function keptDayOf(state: Pick<PlanPosition, 'nextDayIndex' | 'doneDays'> & { partial?: Record<number, number> }): number | undefined {
  const share = state.partial?.[state.nextDayIndex];
  return share !== undefined && !movesOn(share) && !state.doneDays.includes(state.nextDayIndex) ? state.nextDayIndex : undefined;
}

export type FinishPosition = PlanPosition & {
  /** Day index → share done, for the partial rings. Empty when the pass started over. */
  partial: Record<number, number>;
  pendingDayIndices?: number[];
};

/**
 * The plan's position after finishing day `dayIndex` with `progress`:
 *   100%       → next day, the day gets its tick (and loses any partial ring).
 *   60 to 99%  → next day, the day keeps (or gets) a partial ring, never a tick it did not earn.
 *   below 60%  → the same day stays up next, with its partial ring.
 * The pass wraps to Day 1 and clears only when no day is left in it (a weekly table moves one week
 * on, never past its last week: advancePlan). Partial marks of other days stay.
 */
export function finishPlanPosition(
  state: PlanPosition & { partial?: Record<number, number>; pendingDayIndices?: number[] },
  plan: Pick<Plan, 'days' | 'progressionMode' | 'weeks'>,
  dayIndex: number,
  progress: Pick<DayProgress, 'share' | 'complete'>,
): FinishPosition {
  const day = Math.max(0, Math.min(plan.days.length - 1, Math.floor(dayIndex)));
  const share = Math.min(1, Math.max(0, Number.isFinite(progress.share) ? progress.share : 0));
  const partial = { ...(state.partial ?? {}) };
  if (!progress.complete && !movesOn(share)) {
    partial[day] = Math.max(partial[day] ?? 0, share);
    return { nextDayIndex: day, weekIndex: state.weekIndex, doneDays: [...state.doneDays], partial, ...(state.pendingDayIndices ? { pendingDayIndices: [...state.pendingDayIndices] } : {}) };
  }
  const rotation = state.pendingDayIndices ? advanceRotation(state, plan.days.length, day) : null;
  const pos = rotation ? {
    nextDayIndex: rotation.nextDayIndex,
    pendingDayIndices: rotation.pendingDayIndices,
    weekIndex: rotation.wrapped ? advancePlan(state, plan.days.length - 1, plan).weekIndex : state.weekIndex,
    doneDays: rotation.wrapped ? [] : [...new Set([...state.doneDays, day])],
  } : fixedAdvance(state, plan, day, partial);
  if (pos.doneDays.length === 0) return { ...pos, partial: {} };
  if (progress.complete) {
    delete partial[day];
    return { ...pos, partial };
  }
  // Moved on with sets left: no tick for this day (unless an earlier pass of it already had one).
  const doneDays = pos.doneDays.filter((d) => d !== day || state.doneDays.includes(day));
  partial[day] = Math.max(partial[day] ?? 0, share);
  return { ...pos, doneDays, partial };
}

/**
 * A fixed schedule (no stored rotation) after `day` moved on. Owner decision Dec 20 (TF1 #14):
 * finishing the last day while earlier days of this pass are still left does not wrap the week;
 * the next day is the first one left after it (in order, round to Day 1). A day is left when it
 * has no tick and did not move on part done. With none left the pass wraps as before.
 */
function fixedAdvance(state: PlanPosition, plan: Pick<Plan, 'days' | 'progressionMode' | 'weeks'>, day: number, partial: Record<number, number>): PlanPosition {
  const count = plan.days.length;
  const left = (i: number) => !state.doneDays.includes(i) && !movesOn(partial[i] ?? 0);
  for (let k = 1; k < count; k++) {
    const i = (day + k) % count;
    if (left(i)) return { nextDayIndex: i, weekIndex: state.weekIndex, doneDays: [...new Set([...state.doneDays, day])].sort((a, b) => a - b) };
  }
  return advancePlan(state, count - 1, plan);
}
