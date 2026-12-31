// The end of a run (PLAN 4.3): the finished row and the plain summary read from it. Pure. Every
// number on the summary comes from the stored row, so the screen and the phone's data always agree.
import type { Run } from '../../db/types';
import type { DistanceUnit } from '../intake/answers';
import { averagePace, fromRunPoint, GAP_SEC, pathLengthM, toSegments, type Segment } from '../gps';
import { formatElapsed } from '../timer';
import { formatDistance, formatPace } from './format';
import type { LiveRun } from './live';
import { TIMED_RUN } from './runTypes';
import { liveRow } from './snapshot';

/** The run row with its end (SPEC 12.11). */
export function finishRun(run: LiveRun, endedAt: number): Run {
  const row = liveRow(run);
  // Location off: no positions to measure the whole length from, so it is start to end.
  return { ...row, ...(row.timeOnly ? { elapsedSec: (endedAt - row.startedAt) / 1000 } : {}), endedAt };
}

export { MIN_RUN_M, runVerdict, type RunVerdict } from './verdict';
import type { RunVerdict } from './verdict';

export const VERDICT_WORDS: Record<Exclude<RunVerdict, 'ok'>, { title: string; line: string }> = {
  'no-gps': { title: 'No GPS on this run', line: 'The phone never found a position it could trust, so there is no distance or route to show.' },
  'time-only': { title: TIMED_RUN, line: 'Location was off for AnyGym, so only the time was kept: no distance, pace or route.' },
  'too-short': { title: 'Too short to measure', line: 'Under 50 m was recorded. That is too little for an honest distance or pace.' },
};

const DASHED_WHERE = 'Dashed: GPS was lost or the run was paused there.';
const DASHED_DISTANCE = 'A GPS gap of up to 5 minutes at a believable speed adds its straight-line distance to the total, but not to the average pace. A longer or faster gap adds no distance.';

/**
 * The caption under a route with dashed stretches (finish screen and run detail), matching the
 * moving clock: neither a pause nor a GPS gap adds moving time (RUN15, the owner, Dec 20; SPEC 12.2).
 * The straight line across a gap is counted exactly when judgePoint marks it `bridged`
 * (gps/filter.ts: at most GAP_BRIDGE_MAX_SEC and a believable speed); it is in the total but left
 * out of average pace (rowPace).
 */
export const DASHED_NOTE = `${DASHED_WHERE} Neither adds moving time. ${DASHED_DISTANCE}`;

/**
 * The same caption for a run saved before RUN15 that holds gap seconds (heldSec): then a GPS gap kept
 * its first GAP_SEC as moving time (PLAN 4.4a's old rule). Saved runs are never rewritten, so theirs
 * still says so (runNote picks it).
 */
export const DASHED_NOTE_HELD = `${DASHED_WHERE} A pause adds no moving time. A GPS gap adds at most its first ${GAP_SEC} seconds, which the clock had already shown. ${DASHED_DISTANCE}`;

/** The same caption where the row cannot tell which rule its time was counted by: it says nothing of the time. */
export const DASHED_NOTE_UNSURE = `${DASHED_WHERE} ${DASHED_DISTANCE}`;

/** The route as solid pieces; the join before a piece with `dashedFromPrev` is drawn dashed. */
export const routeOf = (run: Pick<Run, 'points' | 'gaps'>): Segment[] => toSegments(run.points.map(fromRunPoint), run.gaps);

/**
 * Average pace in seconds per meter from the row: moving time over the distance that has time
 * (`timedM`, the tracker's own figure). Distance bridged across a GPS gap (and, in runs saved
 * before Dec 29, the leg that ends an auto pause) carries no time, so it stays out, as in lib/gps averagePace.
 * A row without `timedM` falls back to the length of the solid pieces (no dashed join counted).
 */
export function rowPace(run: Pick<Run, 'points' | 'gaps' | 'movingSec' | 'distanceM' | 'timedM' | 'heldSec'>): number | null {
  const timedM = run.timedM ?? Math.min(run.distanceM, routeOf(run).reduce((sum, s) => sum + pathLengthM(s.points), 0));
  // The first seconds of a GPS gap are moving time with no distance: no pace is made of them (PLAN 4.4a).
  return averagePace(run.movingSec - (run.heldSec ?? 0), timedM);
}

export type RunSummary = {
  distance: string;
  unit: DistanceUnit;
  time: string;
  pace: string;
  /** The unit the splits were cut in (the run's own; the given unit for a row that does not say). */
  splitUnit: DistanceUnit;
  /** Finished splits only. `time` is null for a split that holds a GPS gap: no time is shown for it. */
  splits: Array<{ n: number; time: string | null }>;
  /** At least one split holds a GPS gap. */
  anyGap: boolean;
};

export function summaryOf(run: Run, unit: DistanceUnit): RunSummary {
  const gaps = new Set(run.splitGaps ?? []);
  return {
    distance: formatDistance(run.distanceM, unit),
    unit,
    time: formatElapsed(run.movingSec),
    pace: formatPace(rowPace(run), unit),
    splitUnit: run.splitUnit ?? unit,
    splits: run.splits.map((sec, i) => ({ n: i + 1, time: gaps.has(i + 1) ? null : formatElapsed(sec) })),
    anyGap: run.splits.some((_, i) => gaps.has(i + 1)),
  };
}

/** What stands in place of a split's time when the split holds a GPS gap. */
export const SPLIT_GAP = 'GPS gap';

/**
 * 0-based indexes of the fastest splits that have a real time (PLAN 4.6). A split that holds a GPS
 * gap is never the best: its seconds are too short. Ties share the mark.
 */
export function bestSplitIndexes(run: Pick<Run, 'splits' | 'splitGaps'>): number[] {
  const gaps = new Set(run.splitGaps ?? []);
  let best = Infinity;
  const idx: number[] = [];
  run.splits.forEach((sec, i) => {
    if (gaps.has(i + 1) || !(sec > 0) || !Number.isFinite(sec)) return;
    if (sec < best - 1e-9) {
      best = sec;
      idx.length = 0;
      idx.push(i);
    } else if (Math.abs(sec - best) <= 1e-9) idx.push(i);
  });
  return idx;
}
