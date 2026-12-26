// The words of the exercise History, Charts and Records screen (PLAN 7.1). Numbers are printed only
// through lib/load's format helpers; nothing here does arithmetic on a weight.
import type { Load, Unit } from '../../../db/types';
import { bodyweightLoad, formatTotal, formatWeight, isDumbbellPair, type Trend } from '../../../lib/load';
import type { Metric } from '../../../lib/liftHistory';
import { weightWords } from '../../../lib/setWords';

/** "Dec 3" (with the year when it is not this year): a chart point, an axis end. */
export function shortDate(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const METRIC_TITLE: Record<Metric, string> = { best: 'Best weight', strength: 'Estimated strength', lifted: 'Total lifted' };

/**
 * A metric's value in words, the way the workout list says the lift's weight: totals with thousands
 * separators; weight added on bodyweight with its plus ("+45 lb", lib/setWords weightWords), never a
 * bare "45 lb" that reads as a 45 lb lift; every other weight as a weight (one dumbbell of a pair:
 * the chart's note says so). `kind`: how the charted lift was loaded (LiftHistory.loadKind).
 */
export function metricText(metric: Metric, value: number, unit: Unit, kind: Load['kind'] | null = null): string {
  if (metric === 'lifted') return formatTotal(value, unit);
  if (kind === 'bodyweight') return weightWords(bodyweightLoad(unit, value)) ?? formatWeight(value, unit);
  return formatWeight(value, unit, kind ?? undefined);
}

/**
 * The line under a chart that says how a dumbbell pair is counted (lib/load isDumbbellPair): Best
 * weight is one dumbbell, Total lifted counts both. Nothing for any other load (one held weight
 * included), and nothing under the strength trend (its tap reads the set as the list words it).
 */
export function chartNote(metric: Metric, kind: Load['kind'] | null): string | null {
  if (kind === null || !isDumbbellPair(kind)) return null;
  if (metric === 'best') return 'Weights are one dumbbell.';
  if (metric === 'lifted') return 'Counts both dumbbells.';
  return null;
}

/** Why a chart with two or more workouts still has no line (honest, never a guessed number). */
export const METRIC_NONE: Record<Metric, string> = {
  best: 'No weight to chart: these sets have no weight on them.',
  strength: 'No strength trend yet: it needs a working set of 1 to 15 reps with a weight.',
  lifted: 'No total to chart: these sets have no weight on them.',
};

/** The strength chart is a trend only (SPEC 6: no estimated max is shown): what it means, in one line. */
export const STRENGTH_EXPLAINED = 'Estimated strength follows your best set each workout. It shows the direction, never a number; tap a point to see the set.';

/** "Up since Nov 3", "Flat since Nov 3", "Down since Nov 3". */
export function trendWords(dir: Trend, since: number): string {
  return `${dir === 'up' ? 'Up' : dir === 'down' ? 'Down' : 'Flat'} since ${shortDate(since)}`;
}

/** Assisted machines take weight off, so their numbers mean the opposite: no estimated strength. */
export const isAssisted = (name: string): boolean => /assist/i.test(name);
