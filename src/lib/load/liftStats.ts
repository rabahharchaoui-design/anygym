// One lift's numbers per session (PLAN 7.1, SPEC 21.1 Charts and Records): the best working weight,
// the total lifted and the strength estimate, all in one unit. Pure; the only weight math of the
// exercise History, Charts and Records screen.
//
// The strength estimate is the ONE estimate of SPEC 15 (line 436): coach.ts estimatedMax, Epley for 1
// to 10 reps, Brzycki above 10. Here only sets it can speak for give one: a sure working set of 1 to
// 15 reps with a weight. Over 15 reps, unsure, warm up, drop, failed (no rep), bodyweight (with or
// without weight added), assisted and timed sets give none. SPEC 6 (line 186): the estimate is never
// shown as a number; the screen draws only its trend, and a tap reads the real set behind it.
import type { Load, SetKind, Unit } from '../../db/types';
import { estimatedMax, MAX_ESTIMATE_REPS } from './coach';
import { comparableWeight } from './compare';
import { totalLifted } from './records';

export type StatSet = { kind: SetKind; reps?: number; seconds?: number; load?: Load; uncertain?: boolean };

/** A working set the app is sure of: kind work (to failure included), not unsure, with a load. */
const sureWork = (s: StatSet): s is StatSet & { load: Load } => s.kind === 'work' && !s.uncertain && !!s.load;

/**
 * The strength estimate of one set in `unit` (coach.ts estimatedMax), or null (see above).
 * `assisted`: the machine takes weight off, so its number would mean the opposite: none.
 */
export function strengthEstimate(set: StatSet, unit: Unit, assisted = false): number | null {
  if (assisted || !sureWork(set)) return null;
  const { load, reps } = set;
  if (load.kind === 'bodyweight' || load.kind === 'timed') return null;
  if (reps === undefined || !Number.isInteger(reps) || reps < 1 || reps > MAX_ESTIMATE_REPS) return null;
  const weight = comparableWeight(load, unit);
  return weight > 0 ? estimatedMax(weight, reps) : null;
}

/** One session's numbers for a lift, in `unit`; null where the sets give no sure number. */
export type LiftStats = {
  best: number | null;
  /** The best strength estimate (never shown) and the logged set it came from (shown). */
  strength: number | null;
  strengthSet: (StatSet & { load: Load }) | null;
  lifted: number | null;
};

/**
 * The best working weight (the compared weight: one dumbbell of a pair, the added weight on
 * bodyweight), the best strength estimate with its set, and the total lifted (working sets, drop sets
 * included, as every "Total lifted" in the app) of one session's sets of one lift. Warm ups and
 * unsure sets never count.
 */
export function liftStats(sets: readonly StatSet[], unit: Unit, assisted = false): LiftStats {
  const work = sets.filter(sureWork).filter((s) => s.load.kind !== 'timed');
  const weights = work.map((s) => comparableWeight(s.load, unit)).filter((w) => w > 0);
  let strength: number | null = null;
  let strengthSet: LiftStats['strengthSet'] = null;
  for (const s of work) {
    const e = strengthEstimate(s, unit, assisted);
    if (e !== null && (strength === null || e > strength)) {
      strength = e;
      strengthSet = s;
    }
  }
  const counted = sets.filter((s): s is StatSet & { load: Load } => s.kind !== 'warmup' && !s.uncertain && !!s.load && s.load.kind !== 'timed');
  const lifted = totalLifted(counted, unit);
  return { best: weights.length ? Math.max(...weights) : null, strength, strengthSet, lifted: lifted > 0 ? lifted : null };
}

export type Trend = 'up' | 'flat' | 'down';

/** Under 1% apart is flat (SPEC 15's plateau line); else up or down. Compares estimates only. */
export function trendOf(first: number, last: number): Trend {
  if (!(first > 0) || Math.abs(last - first) < first * 0.01) return 'flat';
  return last > first ? 'up' : 'down';
}
