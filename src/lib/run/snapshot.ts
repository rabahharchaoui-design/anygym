// A live run written down and read back (PLAN 4.3, SPEC 13.3: "app killed mid run: run restores,
// gap recorded"). Pure. The run row holds the track; the snapshot holds the rest of the state, so a
// run that comes back continues with the very same numbers. It always comes back paused: the time
// away is a pause, never moving time, and the line breaks there.
import type { Run } from '../../db/types';
import type { DistanceUnit } from '../intake/answers';
import { fromRunPoint, pauseTrack, processTrack, readTracker, toRunGaps, toRunPoint, toRunShifts, unitMeters, type TrackBreak, type TrackInput, type TrackerState } from '../gps';
import { INTERVAL_PRESETS, RUN_TYPES, type RunType } from './goal';
import { PRESET_PLANS, sanitizePlan, startIntervals, type IntervalChoice, type IntervalState } from './intervals';
import { FIX_LAG_MS, TIMED_LIVE_MS, type LiveRun, type RunGoal } from './live';

export const SNAPSHOT_VERSION = 1;

export type RunSnapshot = {
  v: typeof SNAPSHOT_VERSION;
  id: string;
  type: RunType;
  goal: RunGoal | null;
  intervalPreset: IntervalChoice | null;
  /** Interval runs only (PLAN 4.4): the blocks and how far their clock got. */
  intervals?: { plan: IntervalState['plan']; activeMs: number } | null;
  unit: DistanceUnit;
  tracker: TrackerState;
  breaks: TrackBreak[];
  /**
   * When it was written (PLAN 4.4c). The clock on the screen had counted the time since the last
   * position up to then (pendingMs), so a restore pauses from this moment and keeps it. Snapshots
   * from before 4.4c have none: they restore with the counted time only.
   */
  savedAt?: number;
};

/** The run as its row (SPEC 12.11), without an end: saved every few seconds while it runs. */
export function liveRow(run: LiveRun): Run {
  const r = readTracker(run.tracker);
  return {
    id: run.id,
    startedAt: run.startedAt,
    type: run.type,
    ...(run.goal ? { goal: run.goal.label } : {}),
    movingSec: r.movingSec,
    ...(r.timeOnly ? { timeOnly: true as const } : {}),
    elapsedSec: r.elapsedSec,
    distanceM: r.distanceM,
    points: run.points.map(toRunPoint),
    gaps: toRunGaps(run.breaks),
    ...(run.breaks.some((b) => b.kind === 'shift') ? { shifts: toRunShifts(run.breaks) } : {}),
    splits: r.splits.full.map((s) => s.sec),
    splitGaps: r.splits.full.filter((s) => s.gap).map((s) => s.index),
    splitUnit: run.unit,
    timedM: run.tracker.timedM,
    ...(run.tracker.heldMs ? { heldSec: run.tracker.heldMs / 1000 } : {}),
    ...(run.autoPauses ? { autoPauses: run.autoPauses.map(([a, b]) => [a, b] as [number, number]) } : {}),
    ...(run.intervalPreset ? { intervalPreset: run.intervalPreset } : {}),
  };
}

export const toSnapshot = (run: LiveRun, savedAt?: number): RunSnapshot => ({
  v: SNAPSHOT_VERSION,
  id: run.id,
  type: run.type,
  goal: run.goal,
  intervalPreset: run.intervalPreset,
  ...(run.intervals ? { intervals: { plan: run.intervals.plan, activeMs: run.intervals.activeMs } } : {}),
  unit: run.unit,
  tracker: run.tracker,
  breaks: run.breaks,
  ...(savedAt !== undefined ? { savedAt } : {}),
});

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isType = (v: unknown): v is RunType => RUN_TYPES.some((t) => t.value === v);
const isPreset = (v: unknown): v is IntervalChoice => v === 'custom' || INTERVAL_PRESETS.some((p) => p.id === v);

/** The interval clock read back. It stands until the run is resumed (the time away is not counted). */
function intervalsFrom(v: unknown): IntervalState | null {
  const i = v as Partial<{ plan: unknown; activeMs: unknown }> | null;
  if (!i || typeof i !== 'object') return null;
  const plan = sanitizePlan(i.plan);
  return plan && num(i.activeMs) && i.activeMs >= 0 ? { plan, activeMs: i.activeMs, at: null } : null;
}

function goalFrom(v: unknown): RunGoal | null {
  const g = v as Partial<{ kind: string; meters: number; seconds: number; label: string }> | null;
  if (!g || typeof g !== 'object' || typeof g.label !== 'string') return null;
  if (g.kind === 'distance' && num(g.meters) && g.meters > 0) return { kind: 'distance', meters: g.meters, label: g.label };
  if (g.kind === 'time' && num(g.seconds) && g.seconds > 0) return { kind: 'time', seconds: g.seconds, label: g.label };
  return null;
}

function trackerFrom(v: unknown): TrackerState | null {
  const t = v as Partial<TrackerState> | null;
  if (!t || typeof t !== 'object') return null;
  const ok = num(t.splitM) && t.splitM >= 1 && num(t.distanceM) && num(t.timedM) && num(t.movingMs) && (t.timedAt === undefined || num(t.timedAt)) && typeof t.autoPause === 'boolean' && Array.isArray(t.recent) && Array.isArray(t.pace) && !!t.splits && Array.isArray(t.splits.full) && !!t.splits.open;
  // Snapshots from before PLAN 4.4a have no held time; from before 4.6a no clock rule (standing stopped the clock).
  return ok ? ({ ...t, heldMs: num(t.heldMs) ? t.heldMs : 0, stopped: typeof t.stopped === 'boolean' ? t.stopped : t.still === true } as TrackerState) : null;
}

/** Reads a stored snapshot (JSON text). Null when it is missing, broken or belongs to another run. */
export function parseSnapshot(text: string | null | undefined, runId: string): RunSnapshot | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Partial<RunSnapshot> | null;
    if (!s || s.v !== SNAPSHOT_VERSION || s.id !== runId || !isType(s.type) || (s.unit !== 'km' && s.unit !== 'mi')) return null;
    const tracker = trackerFrom(s.tracker);
    if (!tracker || !Array.isArray(s.breaks)) return null;
    return { v: SNAPSHOT_VERSION, id: runId, type: s.type, goal: goalFrom(s.goal), intervalPreset: isPreset(s.intervalPreset) ? s.intervalPreset : null, intervals: intervalsFrom(s.intervals), unit: s.unit, tracker, breaks: s.breaks, ...(num(s.savedAt) ? { savedAt: s.savedAt } : {}) };
  } catch {
    return null;
  }
}

/**
 * Seconds the row says a clock without positions counted, or 0 when they are impossible: it runs in
 * real time from GO, so never more than has passed since (FIX_LAG_MS: the phone's clock may be set right).
 */
const clockSec = (row: Run, sec: unknown, now: number | undefined): number =>
  num(sec) && sec > 0 && num(sec * 1000) && row.startedAt >= TIMED_LIVE_MS && (now === undefined || sec * 1000 <= now - row.startedAt + FIX_LAG_MS) ? sec : 0;

/**
 * The time a run with location off had counted before its track began: the row says so itself
 * (heldSec, saved with the points in one write), and no replay of the points can know it. Only for a
 * run since such runs exist: older held seconds were part of a GPS gap, and come back as they did.
 * Held time is the whole clock when the track begins and the clock only grows after it (timed.ts), so
 * a row never holds more than its movingSec: one that does is broken and holds none.
 */
const heldBeforeTrack = (row: Run, now?: number): number => (row.points.length > 0 && row.heldSec !== undefined && row.heldSec <= row.movingSec ? clockSec(row, row.heldSec, now) * 1000 : 0);

/**
 * The clock of a run still on time only (location never came on): there are no points to replay, and
 * the row says itself that only the time was kept, and how much. 0: the row does not prove one.
 */
const timeOnlySec = (row: Run, now?: number): number => (row.timeOnly === true && row.points.length === 0 ? clockSec(row, row.movingSec, now) : 0);

/**
 * The track alone, replayed (no snapshot to go by): every stored break becomes a pause, so no
 * distance is ever added across one. Less exact than the snapshot (time spent standing between two
 * recorded points counts), which is why it is only the fallback.
 */
function replay(row: Run, unit: DistanceUnit, autoPause: boolean, now?: number): { tracker: TrackerState; breaks: TrackBreak[] } {
  const after = new Map(row.gaps.map(([fromT, toT]) => [toT, fromT]));
  const inputs: TrackInput[] = [];
  for (const p of row.points) {
    if (after.has(p[2])) inputs.push({ type: 'pause' }, { type: 'resume' });
    inputs.push({ type: 'point', point: fromRunPoint(p) });
  }
  const out = processTrack(inputs, { splitM: unitMeters(unit), autoPause, heldMs: heldBeforeTrack(row, now) });
  // Time only: the clock stands at the row's time and goes on by itself from Resume (gps timed.ts).
  const movingMs = timeOnlySec(row, now) * 1000;
  return { tracker: movingMs ? { ...out.state, movingMs, timedAt: row.startedAt + movingMs } : out.state, breaks: out.breaks };
}

/**
 * A run that was still going when the app closed, back as a live run: paused by hand, marked
 * `closed`. With a snapshot it is exact; without one the track is replayed. `now` (the engine gives
 * it): a snapshot stamped after it (the phone's clock was set back) adds no moving time (PLAN 4.6a 9).
 */
export function restoreLive(row: Run, snapshot: RunSnapshot | null, fallback: { unit: DistanceUnit; autoPause: boolean }, now?: number): LiveRun {
  const points = row.points.map(fromRunPoint);
  const last = points[points.length - 1] ?? null;
  // The snapshot is only trusted when it ends where the stored track ends; with time only, where the
  // stored clock stands (the two are written together, so theirs are the same).
  const timeOnly = timeOnlySec(row, now);
  const fits = snapshot && (snapshot.tracker.lastRecorded?.t ?? null) === (last?.t ?? null) && (!timeOnly || snapshot.tracker.movingMs / 1000 === timeOnly);
  const unit = snapshot?.unit ?? fallback.unit;
  const { tracker, breaks } = fits ? snapshot : replay(row, unit, fallback.autoPause, now);
  const intervalPreset = snapshot?.intervalPreset ?? (isPreset(row.intervalPreset) ? row.intervalPreset : null);
  // The interval clock comes from the snapshot alone (the track cannot tell it). With no snapshot a
  // preset starts its blocks again; a custom set that was not written down runs on as a free run.
  const intervals = snapshot?.intervals ? { ...snapshot.intervals, at: null } : !snapshot && intervalPreset && intervalPreset !== 'custom' ? startIntervals(PRESET_PLANS[intervalPreset]) : null;
  // Paused from the moment of the snapshot: the time the clock had shown by then stays (PLAN 4.4c),
  // and the way walked inside the wide standing circle joins the track (PLAN 4.6b).
  const paused = pauseTrack(tracker, fits && snapshot.savedAt !== undefined && (now === undefined || snapshot.savedAt <= now) ? snapshot.savedAt : undefined);
  return {
    id: row.id,
    startedAt: row.startedAt,
    type: snapshot?.type ?? (isType(row.type) ? row.type : 'free'),
    goal: snapshot?.goal ?? null,
    intervalPreset,
    intervals,
    unit,
    tracker: paused.state,
    points: paused.point ? [...points, paused.point] : points,
    breaks,
    // Grok run audit 1222-1520: the dot is where the track ends now, after the withheld leg joined it
    // (the replay guard after Resume measures from it).
    here: paused.point ?? last,
    closed: true,
    gps: null,
    // A row from before TF1 (Dec 11) says nothing of its auto pauses: it stays that way (pausedOld.ts).
    ...(Array.isArray(row.autoPauses) ? { autoPauses: row.autoPauses.map(([a, b]) => [a, b] as [number, number]) } : {}),
  };
}
