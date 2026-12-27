// Plain words for History (SPEC 13.1). Names come from the plan, the exercise list, the catalog or an
// imported name kept as it is (PLAN 3.2); nothing is guessed.
import { exerciseNameOf } from '../../data/importMatch';
import { planById } from '../../data/plans';
import type { Run, Session } from '../../db/types';
import type { DistanceUnit } from '../../lib/intake/answers';
import { distanceWithUnit } from '../../lib/run/format';
import { TIMED_RUN, runLabel } from '../../lib/run/runTypes';
import { runVerdict } from '../../lib/run/verdict';
import { formatElapsed } from '../../lib/timer';
import { dayIndexOf } from '../../lib/plans';
import { dayWorkout } from '../../lib/planWorkout';
import { dayTitle } from '../plans/planWords';
import { IMPORTED_LABEL, isImportOrder } from '../../lib/import/importOrder';
import { sessionTime } from '../../lib/workoutTime';
import type { LoggedWorkout } from '../../lib/recovery';
import { isQuickFromPlanDay, QUICK_FALLBACK, quickFromLabel, quickLabel } from '../../lib/workoutLabel';

/** The plan day a workout was started from (also a Quick build of it), or undefined. */
function sourceDay(session: Session) {
  const plan = planById(session.planId);
  const i = plan ? dayIndexOf(plan, session.dayId) : -1;
  return plan && i >= 0 ? plan.days[i] : undefined;
}

/**
 * The title of a workout with a plan day: "Day 3 · Back and biceps", or for a Quick workout built
 * from that day "Quick · from Day 3 · Back and biceps" (PLAN M19a2). Undefined without a plan day.
 * The one place a plan day names a workout: History, its detail, the finish screen, Today's resume
 * card and the workout's own list all read it.
 */
export function planDayTitle(session: Session): string | undefined {
  const day = sourceDay(session);
  if (!day) return undefined;
  const title = dayTitle(day.n, day.name);
  return isQuickFromPlanDay(session) ? quickFromLabel(title) : title;
}

/**
 * "Day 3 · Back and biceps" for a plan day ("Quick · from Day 3 · …" when built in Quick), the
 * exercise for an imported one, else what was logged (PLAN HT1: "Quick · Back + Shoulders",
 * lib/workoutLabel.ts), "Quick workout" without `logged`.
 */
export function workoutTitle(session: Session, logged?: Pick<LoggedWorkout, 'sets'>): string {
  if (session.imported) {
    const ids = session.exerciseIds ?? [];
    return ids.length === 1 ? (exerciseNameOf(ids[0]!) ?? 'Imported workout') : 'Imported workout';
  }
  return planDayTitle(session) ?? (logged ? quickLabel(logged) : QUICK_FALLBACK);
}

/** The resume bar's short name: "Day 1" for a plan day, else "Workout" (a Quick build of a plan day too, PLAN M19a2). */
export function workoutShortTitle(session: Session): string {
  const day = sourceDay(session);
  return day && !isQuickFromPlanDay(session) ? `Day ${day.n}` : 'Workout';
}

/** "Fri, Oct 24", with the year when it is not this year. "Imported" for imported workouts (no date, SPEC 9.3). */
export function workoutDate(ts: number, now = Date.now()): string {
  if (isImportOrder(ts)) return IMPORTED_LABEL;
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const setCount = (n: number): string => `${n} ${n === 1 ? 'set' : 'sets'}`;

/** Exercise names for a workout: the plan day's names first, then the exercise list, else the id. */
export function exerciseNamer(session: Session): (id: string) => string {
  const plan = planById(session.planId);
  const i = plan ? dayIndexOf(plan, session.dayId) : -1;
  const names = new Map(plan && i >= 0 ? dayWorkout(plan, i, session.weekIndex ?? 0).map((e) => [e.exerciseId, e.name]) : []);
  return (id) => names.get(id) ?? exerciseNameOf(id) ?? id;
}

/**
 * Imported workouts of the same exercise, numbered in file order ("Workout 1 of 2"), so rows with
 * the same name tell apart. Only groups of two or more get a number.
 */
export function importNumbers(sessions: readonly Session[]): Map<string, { n: number; of: number }> {
  const groups = new Map<string, Session[]>();
  for (const s of sessions) {
    if (!s.imported) continue;
    const key = workoutTitle(s);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const out = new Map<string, { n: number; of: number }>();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const ordered = [...list].sort((a, b) => (a.importSeq ?? a.startedAt) - (b.importSeq ?? b.startedAt));
    ordered.forEach((s, i) => out.set(s.id, { n: i + 1, of: ordered.length }));
  }
  return out;
}

const NO_DISTANCE = 'No distance recorded';
/** A timed run (location off): the time is real, there is no distance. */
const timeOnly = (run: Run): boolean => runVerdict(run) === 'time-only';

/** "Intervals", or "Distance · 5 km" when the run had a goal; "Timed run" with location off (the words the run summary uses). */
export const runTitle = (run: Run): string => (timeOnly(run) ? TIMED_RUN : `${runLabel(run.type)}${run.goal ? ` · ${run.goal}` : ''}`);

/** "5.02 km · 31:08". A run with no usable distance (SPEC 12.3: no GPS) shows words, never numbers. */
export function runFacts(run: Run, unit: DistanceUnit): string {
  if (timeOnly(run)) return `${formatElapsed(run.movingSec)} · time only`;
  return runVerdict(run) === 'ok' ? `${distanceWithUnit(run.distanceM, unit)} · ${formatElapsed(run.movingSec)}` : NO_DISTANCE;
}

/** A History row's right side (board 11): the main number in bold and a small detail under it. */
export type RowFacts = { main: string; detail?: string };

/** A workout: its time when the app knows it (start and finish both saved), the sets under it; else the sets alone. */
export function workoutFacts(session: Session, sets: number): RowFacts {
  const time = sessionTime(session);
  return time ? { main: time.words, detail: setCount(sets) } : { main: setCount(sets) };
}

/** A run: distance, the moving time under it. A run with no usable distance says so in words, never a number. */
export function runRowFacts(run: Run, unit: DistanceUnit): RowFacts {
  if (timeOnly(run)) return { main: formatElapsed(run.movingSec), detail: 'Time only' };
  return runVerdict(run) === 'ok' ? { main: distanceWithUnit(run.distanceM, unit), detail: formatElapsed(run.movingSec) } : { main: '', detail: NO_DISTANCE };
}
