import { add, formatAmount } from '../load';
import { countsAsWorkout, weekCount, weekStreak, type WorkoutFact } from '../streak';
import { SINGLE_BADGES, STREAK_WEEKS, WORKOUT_TIERS, LIFTED_TIERS, type BadgeId, type Tier } from './catalog';
import type { EarnedBadge } from './award';

export type BadgeEntry = { id: BadgeId; earned?: EarnedBadge; progress: string; ladder?: readonly Tier[] };
// Early bird and night owl go by the START time (SPEC 17.1, lib/streak/moments.ts), so the hint says Start.
const hints: Record<(typeof SINGLE_BADGES)[number], string> = {
  'first-workout': 'Finish a workout', 'streak-3': '', 'streak-7': '', 'streak-30': '',
  'week-complete': '', 'new-pr': 'Set a new personal record', 'early-bird': 'Start a workout before 7 AM',
  'night-owl': 'Start a workout after 9 PM', 'new-city': 'Work out in a new city', comeback: 'Come back after 14 days off',
  // PLAN 5.3: how to earn each (gymRules.ts, runRules.ts). Iron week is the strict one: every day of
  // the plan, where Week complete counts any workout, Quick too, against the weekly goal.
  'hotel-hero': 'Work out at a gym you added as a Hotel gym',
  'iron-week': 'Do every day of your plan (3 days a week or more) in one week',
  'plate-master': 'Lift 225 lb (100 kg) on a barbell',
  '5k': 'Run 5 km in one run', '10k': 'Run 10 km in one run', 'half-marathon': 'Run a half marathon, 21.1 km',
};

const display = (value: number) => Number(formatAmount(value)).toLocaleString('en-US', { maximumFractionDigits: 2 });

/** Grid and tier ladder use the same counted workouts and totals as the award rules. */
export function badgeProgress(owned: readonly EarnedBadge[], facts: readonly WorkoutFact[], goal: number, now: number): BadgeEntry[] {
  const have = new Map(owned.map((b) => [b.id, b]));
  const workouts = facts.filter((w) => countsAsWorkout(w) && w.startedAt <= now);
  const streak = weekStreak(workouts, now, goal);
  const week = weekCount(workouts, now, goal);
  const singles = SINGLE_BADGES.map((id): BadgeEntry => {
    const earned = have.get(id);
    const target = id in STREAK_WEEKS ? STREAK_WEEKS[id as keyof typeof STREAK_WEEKS] : 0;
    const progress = target ? `${Math.min(streak, target)} of ${target} weeks` : id === 'week-complete' ? `${Math.min(week.count, goal)} of ${goal} workouts this week` : hints[id];
    return { id, earned, progress };
  });
  const family = (tiers: readonly Tier[], amount: number): BadgeEntry => {
    const highest = [...tiers].reverse().find((t) => have.has(t.id));
    const chosen = highest ?? tiers[0]!;
    const next = tiers.find((t) => !have.has(t.id));
    const progress = next ? `${display(Math.min(amount, next.target))} of ${display(next.target)} ${next.family === 'workouts' ? 'workouts' : 'lb'}` : 'All tiers earned';
    return { id: chosen.id, earned: have.get(chosen.id), progress, ladder: tiers };
  };
  return [...singles, family(WORKOUT_TIERS, workouts.length), family(LIFTED_TIERS, add(...workouts.map((w) => w.liftedLb)))];
}
