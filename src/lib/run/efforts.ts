// Best efforts on a stored run (PLAN 4.6, SPEC 12.9). Pure. A time counts only along a continuous
// stretch: a GPS gap breaks it (that distance has no honest time), and a step faster than the
// tracker's own speed limit is not a human effort. Nothing here is guessed past the points.
// PLAN R6 (2): every reader takes the run's stored gaps and shifts. A shift (a move of the estimate, also
// in Run.gaps, PLAN 4.4f 5) is no lost GPS: the stretch goes on and its time counts, but the estimate's
// jump adds no meters, so an effort is never faster than the run. A run without shifts reads as before.
import type { RunPoint } from '../../db/types';
import { dashedGaps, fromRunPoint, haversineM, MAX_SPEED_MPS, type GpsPoint } from '../gps';

/** One sample of a continuous stretch: meters and seconds from the stretch's own start. */
export type TimedSample = { m: number; sec: number };

/** Float noise only. A meter short of the distance is not the distance. */
const EPS_M = 1e-3;

const ordered = (points: readonly RunPoint[]): GpsPoint[] =>
  points
    .map(fromRunPoint)
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);

type Pairs = ReadonlyArray<readonly [number, number]>;
/** The run's breaks as the steps read them: real ones (gap or pause) and moves of the estimate. */
type Breaks = { gaps: Map<number, number>; shifts: Map<number, number> };
const pairsAt = (pairs: Pairs): Map<number, number> => new Map(pairs.map(([from, to]) => [from, to]));
/** TF1 DECISION Dec 11: an auto pause (Run.autoPauses) breaks a stretch like a gap: its time is no effort's. */
const breaksOf = (gaps: Pairs, shifts: Pairs, paused: Pairs): Breaks => ({ gaps: pairsAt([...dashedGaps(gaps, shifts), ...paused]), shifts: pairsAt(shifts) });

/** A step the clock can stand behind, or null when a gap, a clock error or an impossible speed breaks the stretch. */
function stepOf(a: GpsPoint, b: GpsPoint, breaks: Breaks): { dist: number; sec: number } | null {
  if (breaks.gaps.get(a.t) === b.t) return null;
  const sec = (b.t - a.t) / 1000;
  if (breaks.shifts.get(a.t) === b.t) return sec > 0 ? { dist: 0, sec } : null;
  const dist = haversineM(a, b);
  if (!(sec > 0) || !Number.isFinite(dist) || dist / sec > MAX_SPEED_MPS + 1e-6) return null;
  return { dist, sec };
}

function push(seg: TimedSample[], step: { dist: number; sec: number }): TimedSample[] {
  const last = seg[seg.length - 1] ?? { m: 0, sec: 0 };
  return [...seg, { m: last.m + step.dist, sec: last.sec + step.sec }];
}

/** Every continuous stretch, in order. A break starts a new one; a stretch of one sample is not returned. */
export function timedSegments(points: readonly RunPoint[], gaps: Pairs, shifts: Pairs = [], paused: Pairs = []): TimedSample[][] {
  const pts = ordered(points);
  const gapsAt = breaksOf(gaps, shifts, paused);
  const out: TimedSample[][] = [];
  let cur: TimedSample[] = pts.length ? [{ m: 0, sec: 0 }] : [];
  for (let i = 1; i < pts.length; i++) {
    const step = stepOf(pts[i - 1]!, pts[i]!, gapsAt);
    if (!step) {
      if (cur.length > 1) out.push(cur);
      cur = [{ m: 0, sec: 0 }];
    } else cur = push(cur, step);
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** The stretch from the first point until the first break. Empty when the run has no point. */
export function stretchFromStart(points: readonly RunPoint[], gaps: Pairs, shifts: Pairs = [], paused: Pairs = []): TimedSample[] {
  const pts = ordered(points);
  if (!pts.length) return [];
  const gapsAt = breaksOf(gaps, shifts, paused);
  let cur: TimedSample[] = [{ m: 0, sec: 0 }];
  for (let i = 1; i < pts.length; i++) {
    const step = stepOf(pts[i - 1]!, pts[i]!, gapsAt);
    if (!step) break;
    cur = push(cur, step);
  }
  return cur;
}

/** How far the run goes from the start before the first break, in meters. */
export const openMeters = (points: readonly RunPoint[], gaps: Pairs, shifts: Pairs = [], paused: Pairs = []): number => {
  const seg = stretchFromStart(points, gaps, shifts, paused);
  return seg.length ? seg[seg.length - 1]!.m : 0;
};

/** Seconds to cover `distanceM` starting at sample `from`, interpolating the last step. Null when the stretch is short of it. */
function coverSec(seg: readonly TimedSample[], from: number, distanceM: number): number | null {
  if (!(distanceM > 0) || from >= seg.length) return null;
  const origin = seg[from]!;
  const need = origin.m + distanceM;
  let j = from + 1;
  while (j < seg.length && seg[j]!.m < need - EPS_M) j++;
  if (j >= seg.length) return null;
  const a = seg[j - 1]!;
  const b = seg[j]!;
  if (b.m + EPS_M < need) return null;
  const span = b.m - a.m;
  const frac = span > EPS_M ? Math.min(1, Math.max(0, (need - a.m) / span)) : 1;
  const dt = a.sec + (b.sec - a.sec) * frac - origin.sec;
  if (!(dt > 0) || distanceM / dt > MAX_SPEED_MPS + 1e-6) return null;
  return dt;
}

/** Fastest seconds to cover `distanceM` inside any one stretch. Null when no stretch reaches it. */
export function bestEffortSec(points: readonly RunPoint[], gaps: Pairs, distanceM: number, shifts: Pairs = [], paused: Pairs = []): number | null {
  if (!(distanceM > 0)) return null;
  let best: number | null = null;
  for (const seg of timedSegments(points, gaps, shifts, paused)) {
    let j = 1;
    for (let i = 0; i < seg.length; i++) {
      const need = seg[i]!.m + distanceM;
      while (j < seg.length && seg[j]!.m < need - EPS_M) j++;
      if (j >= seg.length) break;
      const dt = coverSec(seg, i, distanceM);
      if (dt !== null && (best === null || dt < best)) best = dt;
    }
    // TF1-run: the fastest window may also end on a sample and start between two earlier ones (time
    // is read along the step as it is at the far end), so those windows are tried too.
    let start = 0;
    for (let end = 1; end < seg.length; end++) {
      const target = seg[end]!.m - distanceM;
      if (target < -EPS_M) continue;
      while (start + 1 < end && seg[start + 1]!.m <= target) start++;
      const a = seg[start]!;
      const b = seg[start + 1]!;
      const span = b.m - a.m;
      const frac = span > EPS_M ? Math.max(0, Math.min(1, (target - a.m) / span)) : 1;
      const dt = seg[end]!.sec - (a.sec + frac * (b.sec - a.sec));
      if (dt > 0 && distanceM / dt <= MAX_SPEED_MPS + 1e-6 && (best === null || dt < best)) best = dt;
    }
  }
  return best;
}

/** Seconds from the start of the run to cover `distanceM`, stopping at the first break. */
export const timeFromStartSec = (points: readonly RunPoint[], gaps: Pairs, distanceM: number, shifts: Pairs = [], paused: Pairs = []): number | null =>
  coverSec(stretchFromStart(points, gaps, shifts, paused), 0, distanceM);
