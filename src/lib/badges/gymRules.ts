// The three PLAN 5.3 badges a finished workout earns (SPEC 17: Hotel Hero, Iron Week, Plate Master;
// SPEC 17.1 wins on numbers). Pure: saved facts in, yes or no out. Every rule needs the workout to
// count (lib/streak countsAsWorkout: finished here, a working set), and a badge the app is not sure
// of is never produced (no bad data). G's decisions (Dec 16, build brief 5.3):
//   - hotel-hero: a counted workout at a gym the user made from the "Hotel gym" preset. The gym
//     stores it as Gym.type 'hotel' (db/gymList.ts from the + New gym preset, db/intake.ts from the
//     intake's "Hotel gyms" place); never read from the gym's name.
//   - iron-week: every planned day of the active plan done in one Monday to Sunday week, only with a
//     plan of at least 3 days a week. Only plan day workouts count (a Quick workout never stands in).
//     Stricter than week-complete, which counts any workout (Quick too) against the weekly goal.
//   - plate-master: a working set (never a warm up, never an unsure set) on a barbell lift (the
//     catalog's load type, never a machine, Smith or dumbbells) whose total is at least 225 lb at a
//     lb gym or 100 kg at a kg gym. The total is the stored one lib/load made; lib/load compares it.
import type { BarId, Load, SetKind, Unit } from '../../db/types';
import type { ExerciseLoadType } from '../loadTypeRule';
import { reaches } from '../load';
import { weekOf } from '../streak/week';
import { countsAsWorkout, type WorkoutFact } from '../streak/types';
import type { BadgeId } from './catalog';

/**
 * A saved workout with what these three rules read (db/gymBadges.ts builds it). Kept out of
 * WorkoutFact and earnedBy on purpose: this code and its reads load only when a workout is saved
 * or its finish screen opens, never at the app's start.
 */
export type GymFact = WorkoutFact & {
  /** Its gym was made from the Hotel gym preset (Gym.type 'hotel'). */
  hotel?: true;
  /** The day of the active plan it was (familyDayIndex), only for a plan day workout (countsForPlan); missing otherwise. */
  planDay?: number;
  /** It holds a sure working set of two plates on a barbell (twoPlateSet). */
  twoPlates?: true;
};

/** Two 45 lb plates a side on a 45 lb bar, or two 20 kg plates a side on a 20 kg bar (SPEC 17). */
export const TWO_PLATES: Readonly<Record<Unit, number>> = { lb: 225, kg: 100 };

/** Iron week needs a plan of at least this many days a week (G, Dec 16). */
export const IRON_WEEK_MIN_DAYS = 3;

export const hotelHero = (w: GymFact): boolean => countsAsWorkout(w) && w.hotel === true;

/** One saved set, as plate-master reads it, with what the catalog says about its exercise. */
export type PlateSet = {
  kind: SetKind;
  uncertain: boolean;
  load?: Pick<Load, 'kind' | 'unit' | 'total' | 'barId' | 'legacyBarUnresolved'>;
  /** The catalog's load type for the exercise (planExercise, else the swap ladder), or undefined. */
  catalogLoad: ExerciseLoadType | undefined;
  /** The catalog's bar for the exercise, when it names one ('smith' for Smith machine lifts). */
  catalogBar: BarId | undefined;
};

/** A sure working set of two plates on a barbell at a gym in `gymUnit`. */
export function twoPlateSet(s: PlateSet, gymUnit: Unit): boolean {
  if (s.kind === 'warmup' || s.uncertain) return false;
  const load = s.load;
  if (!load || load.kind !== 'barbell' || s.catalogLoad !== 'barbell') return false;
  // A Smith machine is a machine; a bar the app could not tell is not sure.
  if (s.catalogBar === 'smith' || load.barId === 'smith' || load.legacyBarUnresolved) return false;
  return reaches(load as Load, gymUnit, TWO_PLATES[gymUnit]);
}

/** The active plan, as iron-week reads it. */
export type PlanWeek = { daysPerWeek: number; days: number };

/**
 * Iron week, as of plan day workout `w`: in w's Monday to Sunday week, the plan day workouts up to it cover
 * every planned day. With a plan of more days than its days a week (a rotation), that many different
 * days and that many workouts; with fewer, every day at least once and daysPerWeek workouts.
 */
export function ironWeek(w: GymFact, workouts: readonly GymFact[], plan: PlanWeek | undefined): boolean {
  // Earned by the plan day that completes the week: a Quick workout's finish never shows it.
  if (!plan || plan.daysPerWeek < IRON_WEEK_MIN_DAYS || plan.days < 1 || !countsAsWorkout(w) || w.planDay === undefined) return false;
  const { start, end } = weekOf(w.startedAt);
  const own = workouts.some((x) => x.id === w.id) ? workouts : [...workouts, w];
  const done = own.filter((x) => countsAsWorkout(x) && x.planDay !== undefined && x.planDay >= 0 && x.planDay < plan.days && x.startedAt >= start && x.startedAt < end && x.startedAt <= w.startedAt);
  const distinct = new Set(done.map((x) => x.planDay)).size;
  return done.length >= plan.daysPerWeek && distinct >= Math.min(plan.days, plan.daysPerWeek);
}

/** The gym badges workout `w` qualifies for at its save, in catalog order (owned ones included). */
export function gymBadgesEarned(w: GymFact, workouts: readonly GymFact[], plan: PlanWeek | undefined): BadgeId[] {
  if (!countsAsWorkout(w)) return [];
  const out: BadgeId[] = [];
  if (hotelHero(w)) out.push('hotel-hero');
  if (ironWeek(w, workouts, plan)) out.push('iron-week');
  if (w.twoPlates) out.push('plate-master');
  return out;
}
