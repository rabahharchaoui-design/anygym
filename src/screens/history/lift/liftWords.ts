// The words of the exercise History, Charts and Records screen (PLAN 7.1). Numbers are printed only
// through lib/load's format helpers; nothing here does arithmetic on a weight.
import type { Unit } from '../../../db/types';
import { formatTotal, formatWeight, type Trend } from '../../../lib/load';
import type { Metric } from '../../../lib/liftHistory';

/** "Dec 3" (with the year when it is not this year): a chart point, an axis end. */
export function shortDate(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const METRIC_TITLE: Record<Metric, string> = { best: 'Best weight', strength: 'Estimated strength', lifted: 'Total lifted' };

/** A metric's value in words: totals with thousands separators, weights as weights. */
export function metricText(metric: Metric, value: number, unit: Unit): string {
  return metric === 'lifted' ? formatTotal(value, unit) : formatWeight(value, unit);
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
