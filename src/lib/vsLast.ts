// "+X% vs last time" under Total lifted (PLAN M18b, docs/finish-celebration.md Sequence 2). Only
// against a TRUE last time: the latest earlier workout that counts (finished here, a working set)
// and is the same workout: exactly the same lifts and, on a plan, the same plan day (the same plan
// family and day). PLAN R7 (3): a partial or swapped plan day, or another day of a rebuilt plan that
// shares a day id, is not the same workout. Anything else (a first time, another day, a changed list,
// nothing lifted either time, not more) says nothing: the line is absent, never "+0%" or a guess. Pure.
import { percentMore } from './load';

export type ComparableWorkout = {
  id: string;
  startedAt: number;
  /** Finished here with a working set (lib/streak countsAsWorkout). */
  counts: boolean;
  planId?: string;
  dayId?: string;
  /** The lifts with a working set. */
  exercises: readonly string[];
  /** Total lifted of the working sets, in one unit for every workout. */
  lifted: number;
};

const sameLifts = (a: readonly string[], b: readonly string[]): boolean => {
  const x = new Set(a);
  const y = new Set(b);
  return x.size > 0 && x.size === y.size && [...x].every((id) => y.has(id));
};

/** The same workout: exactly the same lifts, and on a plan day the same plan day too. */
function sameWorkout(a: ComparableWorkout, b: ComparableWorkout, samePlan: (x: string, y: string) => boolean): boolean {
  if (!sameLifts(a.exercises, b.exercises)) return false;
  const aDay = !!(a.planId && a.dayId);
  const bDay = !!(b.planId && b.dayId);
  if (aDay || bDay) return aDay && bDay && a.dayId === b.dayId && samePlan(a.planId!, b.planId!);
  return true;
}

/** The latest earlier workout that is truly the same one as `now`, or undefined. */
export function lastComparable(now: ComparableWorkout, all: readonly ComparableWorkout[], samePlan: (a: string, b: string) => boolean = (a, b) => a === b): ComparableWorkout | undefined {
  let best: ComparableWorkout | undefined;
  for (const w of all) {
    if (w.id === now.id || !w.counts || !(w.startedAt < now.startedAt)) continue;
    if (!sameWorkout(now, w, samePlan)) continue;
    if (!best || w.startedAt > best.startedAt) best = w;
  }
  return best;
}

/** The whole percent more lifted than the true last time, or null when there is none to say. */
export function vsLastPercent(now: ComparableWorkout, all: readonly ComparableWorkout[], samePlan?: (a: string, b: string) => boolean): number | null {
  if (!now.counts) return null;
  const last = lastComparable(now, all, samePlan);
  return last ? percentMore(now.lifted, last.lifted) : null;
}
