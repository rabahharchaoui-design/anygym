// What a saved plan may still say about its focus. The report was counted when the plan was built;
// when a move's main muscle is corrected later, the saved numbers can stop being true. Checked each
// time a plan is read, against the plan's own moves as they are known today; the saved plan itself
// is never rewritten. Every screen reads the result (Today, Plans, the plan viewer). Pure.
import type { FocusPickId } from '../intake/options';
import type { PlanBlock, PlanDay } from '../plans';
import type { FocusReport } from './focus';
import { focusDayLine } from './focusWords';

/** The focus picks an exercise trains as a main muscle today; null when it is not a lift. */
export type TrainsNow = (exerciseId: string) => readonly FocusPickId[] | null;

type Days = readonly { blocks: readonly PlanBlock[] }[];

/**
 * The report with only what is still true. A pick whose sets no longer add up to its saved total lost
 * some of the moves that were counted for it, and the report does not say which of its sets were the
 * extra ones: nothing is said for it. A day's "first today" stays only while its first lift trains it.
 */
export function focusStillTrue(report: FocusReport, days: Days, trains: TrainsNow): FocusReport {
  const lifts = days.map((d) => d.blocks.flatMap((b) => (b.warmup ? [] : b.items.map((it) => ({ picks: trains(it.exerciseId), sets: b.sets ?? 1 })))).filter((x) => x.picks !== null));
  const setsNow = (id: FocusPickId) => lifts.flat().reduce((n, x) => n + (x.picks!.includes(id) ? x.sets : 0), 0);
  const gone = new Set(report.priorities.filter((p) => p.id !== 'mobility' && setsNow(p.id) < p.total).map((p) => p.id));
  return {
    ...report,
    priorities: report.priorities.filter((p) => !gone.has(p.id)),
    ...(report.dayExtra ? { dayExtra: report.dayExtra.map((d) => d.filter((x) => !gone.has(x.id))) } : {}),
    ...(report.dayLead ? { dayLead: report.dayLead.map((id, i) => (id && lifts[i]?.[0]?.picks?.includes(id) ? id : null)) } : {}),
  };
}

/** Puts a plan's saved report on its days: each day's why is composed from the report's own data, so a saved plan says today's words (never a stale "1 min of stretches"). */
export function applySavedFocus(saved: FocusReport, days: PlanDay[], trains?: TrainsNow): FocusReport {
  const report = trains ? focusStillTrue(saved, days, trains) : saved;
  // A report from before the day data has only its finished sentences: they go when a pick of theirs is no longer true.
  if (!report.dayExtra) { if (report.priorities.length < saved.priorities.length) for (const d of days) delete d.focusWhy; return report; }
  for (const [i, d] of days.entries()) {
    const line = focusDayLine(report.dayExtra[i], report.dayLead?.[i]);
    if (line) d.focusWhy = [line];
    else delete d.focusWhy;
  }
  return report;
}
