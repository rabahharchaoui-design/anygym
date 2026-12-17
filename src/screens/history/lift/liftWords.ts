// The words of the exercise History, Charts and Records screen (PLAN 7.1). Numbers are printed only
// through lib/load's format helpers; nothing here does arithmetic on a weight.
import type { Unit } from '../../../db/types';
import { formatTotal, formatWeight } from '../../../lib/load';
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
  strength: 'No estimated strength yet: it needs a working set of 1 to 12 reps with a weight.',
  lifted: 'No total to chart: these sets have no weight on them.',
};

export const STRENGTH_EXPLAINED = 'Estimated strength: about the most you could lift once, worked out from your best set of 1 to 12 reps.';

/** Assisted machines take weight off, so their numbers mean the opposite: no estimated strength. */
export const isAssisted = (name: string): boolean => /assist/i.test(name);
