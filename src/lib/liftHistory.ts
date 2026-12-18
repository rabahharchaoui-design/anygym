// One exercise's History, Charts and Records (PLAN 7.1, SPEC 21.1, 8.5), from its stored log. Pure.
// - History: every finished workout of it, newest first, the sets as logged (each in its own unit,
//   warm ups and unsure sets marked); imported workouts (no dates, SPEC 17.1) last, in file order.
// - Charts and records follow ONE lift: the newest dated workout's (load kind, Smith or free bar, the
//   gym for machines and Smith, as the record rule keys them). Its numbers come from lib/load
//   liftStats in the current gym's unit; imported workouts never appear on a chart.
// - Heaviest and most reps at a weight are the record rule's own sets (lib/records recordSets, as the
//   finish screen): the latest set it named heaviest ever, else the heaviest of the lift's first
//   workout (bestSetOf), and the latest set it named most reps at a weight. Most lifted in a workout
//   is the highest chart value. Each record keeps its workout's date. The strength estimate (SPEC 15)
//   is never a record and never a shown number (SPEC 6): only its trend, and the set behind each point.
import type { Load, SetKind, Unit, WorkoutSet } from '../db/types';
import { isDumbbellPair, liftStats, trendOf, type LiftStats, type Trend } from './load';
import { bestSetOf, recordSetText, type SetRecord } from './records';

type Lift = { key: string; today: ReadonlyArray<{ kind: SetKind; reps?: number; seconds?: number; load: Load; uncertain: boolean }>; records: readonly SetRecord[] };
export type LogSession = { session: { id: string; startedAt: number; imported: boolean }; gymName?: string; sets: readonly WorkoutSet[]; lifts: readonly Lift[] };

export type HistoryEntry = { sessionId: string; at: number; imported: boolean; gymName?: string; sets: readonly WorkoutSet[] };
export type Metric = 'best' | 'strength' | 'lifted';
/** `set` (strength only): the logged set behind the estimate, in words: what a tap shows, never the estimate. */
export type Point = { sessionId: string; at: number; value: number; set?: string };
export type LiftRecord = { text: string; sessionId: string; at: number; imported: boolean };

export type LiftHistory = {
  dated: HistoryEntry[];
  imported: HistoryEntry[];
  /** Dated workouts of the charted lift, oldest first, each metric only where the sets give a sure number. */
  series: Record<Metric, Point[]>;
  /** Dated workouts the charts follow (2 or more draw a chart). */
  charted: number;
  unit: Unit;
  /** A charted workout was lifted in the other unit and converted. */
  converted: boolean;
  /** Some dated workouts lifted this another way (another bar, load kind or gym's machine): left out of charts and records. */
  otherLifts: boolean;
  /** The charted lift is a dumbbell pair: weights are one dumbbell, totals count both. */
  each: boolean;
  /** How the charted lift was loaded (every charted set the same kind), or null when mixed or none. */
  loadKind: Load['kind'] | null;
  /** The strength estimate's direction from the first charted workout to the last (2 or more estimates). */
  trend?: { dir: Trend; since: number };
  records: { heaviest?: LiftRecord; mostReps?: LiftRecord; lifted?: Point };
};

const entry = (s: LogSession): HistoryEntry => ({ sessionId: s.session.id, at: s.session.startedAt, imported: s.session.imported, ...(s.gymName ? { gymName: s.gymName } : {}), sets: s.sets });

/** The lift a workout is mostly about: the one with the most working sets (the first on a tie). */
const mainLift = (s: LogSession): Lift | undefined =>
  s.lifts.reduce<Lift | undefined>((a, b) => (!a || b.today.filter((x) => x.kind === 'work').length > a.today.filter((x) => x.kind === 'work').length ? b : a), undefined);

/** The highest point (the first to reach it on a tie), or undefined. */
const top = (points: readonly Point[]): Point | undefined => points.reduce<Point | undefined>((a, b) => (!a || b.value > a.value ? b : a), undefined);

/** `sessions` oldest first (readExerciseLog). `unit`: the current gym's. `assisted`: an assisted exercise (no estimated strength). */
export function liftHistory(sessions: readonly LogSession[], unit: Unit, assisted = false): LiftHistory {
  const dated = sessions.filter((s) => !s.session.imported);
  const key = [...dated].reverse().map(mainLift).find((l) => !!l)?.key;
  const ofKey = (s: LogSession) => s.lifts.find((l) => l.key === key);
  const charted = dated.filter((s) => ofKey(s)?.today.some((x) => x.kind === 'work'));
  const series: Record<Metric, Point[]> = { best: [], strength: [], lifted: [] };
  for (const s of charted) {
    const stats: LiftStats = liftStats(ofKey(s)!.today, unit, assisted);
    for (const m of ['best', 'strength', 'lifted'] as const) {
      const value = stats[m];
      if (value === null) continue;
      const set = m === 'strength' && stats.strengthSet ? { set: recordSetText(stats.strengthSet) } : {};
      series[m].push({ sessionId: s.session.id, at: s.session.startedAt, value, ...set });
    }
  }

  const records: LiftHistory['records'] = {};
  const at = (s: LogSession) => ({ sessionId: s.session.id, at: s.session.startedAt, imported: s.session.imported });
  const withKey = key ? sessions.filter((s) => !!ofKey(s)) : [];
  const first = withKey[0];
  const firstBest = first ? bestSetOf(ofKey(first)!.today) : undefined;
  if (first && firstBest && firstBest.kind === 'work' && firstBest.load.kind !== 'timed' && !(firstBest.load.kind === 'bodyweight' && !firstBest.load.added) && firstBest.reps) records.heaviest = { text: recordSetText(firstBest), ...at(first) };
  for (const s of withKey) {
    for (const r of ofKey(s)!.records) {
      if (r.heaviest) records.heaviest = { text: r.setText, ...at(s) };
      if (r.mostReps) records.mostReps = { text: r.setText, ...at(s) };
    }
  }
  const lifted = top(series.lifted);
  if (lifted) records.lifted = lifted;
  const est = series.strength;
  const trend = est.length >= 2 ? { dir: trendOf(est[0]!.value, est[est.length - 1]!.value), since: est[0]!.at } : undefined;

  const loads = charted.flatMap((s) => ofKey(s)!.today.map((x) => x.load));
  return {
    dated: [...dated].reverse().map(entry),
    imported: sessions.filter((s) => s.session.imported).map(entry),
    series,
    charted: charted.length,
    unit,
    converted: loads.some((l) => l.unit !== unit),
    otherLifts: dated.some((s) => s.lifts.some((l) => l.key !== key)),
    each: loads.length > 0 && loads.every((l) => isDumbbellPair(l.kind)),
    loadKind: loads.length > 0 && loads.every((l) => l.kind === loads[0]!.kind) ? loads[0]!.kind : null,
    ...(trend ? { trend } : {}),
    records,
  };
}
