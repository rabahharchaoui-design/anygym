// One lift's numbers per session (PLAN 7.1, SPEC 21.1 Charts and Records): the best working weight,
// the estimated strength and the total lifted, all in one unit. Pure; the only weight math of the
// exercise History, Charts and Records screen.
//
// Estimated strength (an estimated one rep max, PLAN 7.1 decision): Epley, weight × (1 + reps / 30),
// only for a sure working set of 1 to 12 reps with a weight. One rep is the weight itself. Reps over
// 12, bodyweight (with or without weight added), assisted lifts, holds and unsure sets give none:
// never a guessed number. The estimate is rounded DOWN to the unit's plate step (5 lb, 2.5 kg), so it
// never claims more than the sets say.
import type { Load, SetKind, Unit } from '../../db/types';
import { comparableWeight } from './compare';
import { fromInt, toInt } from './exact';
import { minPlateStep } from './increments';
import { totalLifted } from './records';

/** Most reps a set may have to give an estimated strength (PLAN 7.1). */
export const STRENGTH_MAX_REPS = 12;

export type StatSet = { kind: SetKind; reps?: number; seconds?: number; load?: Load; uncertain?: boolean };

/** A working set the app is sure of: kind work (to failure included), not unsure, with a load. */
const sureWork = (s: StatSet): s is StatSet & { load: Load } => s.kind === 'work' && !s.uncertain && !!s.load;

/** `value` rounded down to a multiple of `step`, exactly (1e-9). */
function floorTo(value: number, step: number): number {
  return fromInt(Math.floor(toInt(value) / toInt(step) + 1e-9) * toInt(step));
}

/**
 * Estimated strength of one set in `unit`, or null (see above). `assisted`: the exercise is an
 * assisted one (the machine takes weight off), so its number means the opposite: none.
 */
export function estimatedStrength(set: StatSet, unit: Unit, assisted = false): number | null {
  if (assisted || !sureWork(set)) return null;
  const { load } = set;
  if (load.kind === 'bodyweight' || load.kind === 'timed') return null;
  const reps = set.reps;
  if (reps === undefined || !Number.isInteger(reps) || reps < 1 || reps > STRENGTH_MAX_REPS) return null;
  const weight = comparableWeight(load, unit);
  if (!(weight > 0)) return null;
  if (reps === 1) return load.unit === unit ? weight : floorTo(weight, minPlateStep(unit));
  return floorTo(weight * (1 + reps / 30), minPlateStep(unit));
}

/** One session's numbers for a lift, in `unit`; null where the sets give no sure number. */
export type LiftStats = { best: number | null; strength: number | null; lifted: number | null };

/**
 * The best working weight (the compared weight: one dumbbell of a pair, the added weight on
 * bodyweight), the best estimated strength and the total lifted (working sets, drop sets included,
 * as every "Total lifted" in the app) of one session's sets of one lift. Warm ups and unsure sets
 * never count.
 */
export function liftStats(sets: readonly StatSet[], unit: Unit, assisted = false): LiftStats {
  const work = sets.filter(sureWork).filter((s) => s.load.kind !== 'timed');
  const weights = work.map((s) => comparableWeight(s.load, unit)).filter((w) => w > 0);
  const strengths = work.map((s) => estimatedStrength(s, unit, assisted)).filter((x): x is number => x !== null);
  const counted = sets.filter((s): s is StatSet & { load: Load } => s.kind !== 'warmup' && !s.uncertain && !!s.load && s.load.kind !== 'timed');
  const lifted = totalLifted(counted, unit);
  return {
    best: weights.length ? Math.max(...weights) : null,
    strength: strengths.length ? Math.max(...strengths) : null,
    lifted: lifted > 0 ? lifted : null,
  };
}
