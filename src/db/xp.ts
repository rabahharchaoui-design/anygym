// XP's reads (PLAN 5.2, SPEC 17): the stored history turned into lib/xp's input, then XP and the
// level derived from it on every read. Nothing about XP is stored: a backup and restore, an import,
// Undo of Finish or a deleted workout or set simply give a new history and the new total.
//   - Workouts: the facts the week ring and the badges count (finishEarned.ts badgeContext); their
//     new records are the finish screen's PR rows (history.ts finishedWins, the one record rule),
//     read only for workouts that count.
//   - Runs: measured runs (lib/run runVerdict 'ok'); their records are the run summary's
//     (lib/run recordMoments) over the runs finished before them, so a later run never changes an
//     earlier one's XP; efforts it withholds (an old auto paused run) earn nothing.
//   - Level ups accepted: Level up cards whose raises were kept (coachChanges, not undone).
// Imported by lazy screens only (the finish screen, You), so none of this is in the first download.
import { measurableRuns, happenedBefore, recordMoments } from '../lib/run/records';
import { prRows } from '../lib/prRows';
import { countsAsWorkout } from '../lib/streak';
import { levelReached, sumXp, xpEvents, xpMomentOf, type XpHistory, type XpLevelUp, type XpMoment, type XpRun, type XpWorkout } from '../lib/xp';
import { badgeContext } from './finishEarned';
import { finishedWins, type PastMemo } from './history';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Run, Session } from './types';

export type Namer = (session: Session) => (exerciseId: string) => string;

// The record rule reads every earlier set of each lift, so the PR rows of past workouts are kept
// for as long as the saved workouts are exactly the same (any change to a session, set or gym reads them again).
let memo: { sig: string; prs: Map<string, number> } = { sig: '', prs: new Map() };

function signature(parts: readonly unknown[][]): string {
  let h = 2166136261;
  const text = JSON.stringify(parts);
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${h >>> 0}`;
}

async function prCounts(ids: readonly string[], namer: Namer, db: AnyGymDB): Promise<Map<string, number>> {
  const [sessions, sets, gyms] = await Promise.all([db.sessions.toArray(), db.sets.toArray(), db.gyms.toArray()]);
  const sig = signature([sessions, sets, gyms]);
  if (memo.sig !== sig) memo = { sig, prs: new Map() };
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const own = memo;
  // PLAN PERF1: each lift's earlier history read once for all the workouts worked out here, not once per workout.
  const past: PastMemo = new Map();
  await Promise.all(
    ids
      .filter((id) => !own.prs.has(id))
      .map(async (id) => {
        const s = byId.get(id);
        const won = s ? await finishedWins(id, namer(s), db, past) : undefined;
        own.prs.set(id, won ? prRows(won.groups).length : 0);
      }),
  );
  return own.prs;
}

function runFacts(runs: readonly Run[]): XpRun[] {
  const measured = new Set(measurableRuns(runs).map((r) => r.id));
  const finished = runs.filter((r) => r.endedAt !== undefined);
  return runs.map((r): XpRun => {
    const ok = measured.has(r.id);
    const before = ok ? finished.filter((o) => o.id !== r.id && happenedBefore(o, r)) : [];
    return {
      id: r.id,
      startedAt: r.startedAt,
      ...(r.endedAt !== undefined ? { endedAt: r.endedAt } : {}),
      measured: ok,
      km: ok ? Math.floor(r.distanceM / 1000) : 0,
      records: ok ? recordMoments(r, [...before, r], 'km').length : 0,
      ...(r.city?.trim() ? { city: r.city.trim() } : {}),
    };
  });
}

/** Every stored thing that can earn XP, as lib/xp reads it. */
export async function xpHistory(namer: Namer, db: AnyGymDB = defaultDb): Promise<XpHistory> {
  const [ctx, runs, changes] = await Promise.all([badgeContext(db), db.runs.toArray(), db.coachChanges.toArray()]);
  const counted = ctx.facts.filter(countsAsWorkout).map((f) => f.id);
  const prs = await prCounts(counted, namer, db);
  const workouts = ctx.facts.map((f): XpWorkout => ({ ...f, prs: prs.get(f.id) ?? 0 }));
  const cards = new Map<string, number>();
  for (const c of changes) if (c.source === 'level_up' && c.undoneAt === undefined) cards.set(c.cardId, Math.min(cards.get(c.cardId) ?? Infinity, c.appliedAt));
  const levelUps = [...cards].map(([cardId, at]): XpLevelUp => ({ cardId, at }));
  return { workouts, runs: runFacts(runs), levelUps };
}

export type WorkoutXp = XpMoment & {
  /** The level this workout reached (it crossed into it), or null. */
  levelUp: number | null;
};

/** What one finished workout earned and the total around it; null when it earned nothing (still going, imported, warm ups only). */
export async function workoutXp(sessionId: string, namer: Namer, db: AnyGymDB = defaultDb): Promise<WorkoutXp | null> {
  const m = xpMomentOf(xpEvents(await xpHistory(namer, db)), `workout:${sessionId}`);
  return m ? { ...m, levelUp: levelReached(m.before, m.after) } : null;
}

/** All XP earned so far. */
export async function totalXp(namer: Namer, db: AnyGymDB = defaultDb): Promise<number> {
  return sumXp(xpEvents(await xpHistory(namer, db)));
}
