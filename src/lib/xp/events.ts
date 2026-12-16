// Every XP event in a history (PLAN 5.2). XP is never a stored counter: it is this pure function of
// what is saved (workouts, runs, used Level up cards), so it always agrees with History and comes
// back the same after a backup and restore, an import, Undo of Finish or a deleted workout. Each
// event has a stable key, so one thing is never counted twice, and the result does not depend on
// the order the history is given in.
import { countsAsWorkout, type WorkoutFact } from '../streak';
import { XP_CITY, XP_KM_CAP, XP_LEVEL_UP, XP_PER_KM, XP_PER_SET, XP_PR, XP_RUN, XP_RUN_RECORD, XP_SETS_CAP, XP_WORKOUT } from './rules';

export type XpWorkout = WorkoutFact & {
  /** New lift records of this workout (the finish screen's PR rows), 0 when none. */
  prs: number;
};

export type XpRun = {
  id: string;
  startedAt: number;
  endedAt?: number;
  /** Finished and long enough to measure (lib/run runVerdict 'ok'). */
  measured: boolean;
  /** Whole kilometres (0 when not measured). */
  km: number;
  /** Run records it set at the time (lib/run recordMoments over the runs before it). */
  records: number;
  city?: string;
};

/** A Level up card that was used: its id and when. */
export type XpLevelUp = { cardId: string; at: number };

export type XpHistory = { workouts: readonly XpWorkout[]; runs: readonly XpRun[]; levelUps: readonly XpLevelUp[] };

export type XpKind = 'workout' | 'sets' | 'pr' | 'city' | 'run' | 'distance' | 'run_record' | 'level_up';

export type XpEvent = {
  /** Unique per thing earned: "workout:<id>:sets". */
  key: string;
  kind: XpKind;
  /** What earned it: "workout:<id>", "run:<id>", "card:<id>". */
  source: string;
  /** When it was earned (the save of Finish, the end of the run, the tap on the card). */
  at: number;
  /** How many of the thing (sets, records, km); 1 for a single thing. */
  count: number;
  xp: number;
};

const cityKey = (c: string | undefined): string => c?.trim() ?? '';
const whole = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** Earlier first; the same instant by key, so any insertion order gives the same list. */
const byTime = (a: { at: number; key: string }, b: { at: number; key: string }): number => a.at - b.at || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * The first presence in each town: the new-city badge's rule (an earlier counted workout or an
 * earlier finished run there means it is not new), ordered by start. Returns the source that was first.
 */
function firstInTown(h: XpHistory): Map<string, string> {
  const seen: { city: string; at: number; key: string }[] = [];
  for (const w of h.workouts) if (countsAsWorkout(w) && cityKey(w.city)) seen.push({ city: cityKey(w.city), at: w.startedAt, key: `workout:${w.id}` });
  for (const r of h.runs) if (r.endedAt !== undefined && cityKey(r.city)) seen.push({ city: cityKey(r.city), at: r.startedAt, key: `run:${r.id}` });
  seen.sort(byTime);
  const first = new Map<string, string>();
  for (const s of seen) if (!first.has(s.city)) first.set(s.city, s.key);
  return first;
}

/** Every XP event of the history, earliest first. */
export function xpEvents(h: XpHistory): XpEvent[] {
  const out: XpEvent[] = [];
  const add = (source: string, part: string, kind: XpKind, at: number, count: number, xp: number) => {
    if (count > 0 && xp > 0) out.push({ key: `${source}:${part}`, kind, source, at, count, xp });
  };
  const firstCity = new Set(firstInTown(h).values());
  const ids = new Set<string>();
  for (const w of h.workouts) {
    const source = `workout:${w.id}`;
    if (!countsAsWorkout(w) || ids.has(source)) continue;
    ids.add(source);
    const at = w.endedAt!;
    add(source, 'done', 'workout', at, 1, XP_WORKOUT);
    const sets = Math.min(whole(w.workSets), XP_SETS_CAP);
    add(source, 'sets', 'sets', at, whole(w.workSets), sets * XP_PER_SET);
    add(source, 'prs', 'pr', at, whole(w.prs), whole(w.prs) * XP_PR);
    if (firstCity.has(source)) add(source, 'city', 'city', at, 1, XP_CITY);
  }
  for (const r of h.runs) {
    const source = `run:${r.id}`;
    if (!r.measured || r.endedAt === undefined || ids.has(source)) continue;
    ids.add(source);
    add(source, 'done', 'run', r.endedAt, 1, XP_RUN);
    add(source, 'km', 'distance', r.endedAt, whole(r.km), Math.min(whole(r.km), XP_KM_CAP) * XP_PER_KM);
    add(source, 'records', 'run_record', r.endedAt, whole(r.records), whole(r.records) * XP_RUN_RECORD);
    if (firstCity.has(source)) add(source, 'city', 'city', r.endedAt, 1, XP_CITY);
  }
  for (const c of h.levelUps) {
    const source = `card:${c.cardId}`;
    if (ids.has(source)) continue;
    ids.add(source);
    add(source, 'used', 'level_up', c.at, 1, XP_LEVEL_UP);
  }
  // Earlier first, the same instant by source; one source's events keep their fixed order (a stable sort).
  return out.sort((a, b) => a.at - b.at || (a.source < b.source ? -1 : a.source > b.source ? 1 : 0));
}

export const sumXp = (events: readonly XpEvent[]): number => events.reduce((n, e) => n + e.xp, 0);

export type XpMoment = {
  /** This source's events (its breakdown), in a fixed order. */
  events: XpEvent[];
  gain: number;
  /** Everything earned before it (its own events excluded). */
  before: number;
  /** before + gain: the total as of this workout or run. */
  after: number;
};

/** What one workout or run earned and the total around it; null when it earned nothing (an empty or imported workout). */
export function xpMomentOf(events: readonly XpEvent[], source: string): XpMoment | null {
  const mine = events.filter((e) => e.source === source);
  if (mine.length === 0) return null;
  const at = mine[0]!.at;
  const before = sumXp(events.filter((e) => e.source !== source && (e.at < at || (e.at === at && e.source < source))));
  const gain = sumXp(mine);
  return { events: mine, gain, before, after: before + gain };
}
