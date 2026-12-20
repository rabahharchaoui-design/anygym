// One exercise's whole log for its History, Charts and Records screen (PLAN 7.1, SPEC 21.1, 8.5).
// What it reads, once per change: this exercise's sets (one index read on exerciseId, its duplicate
// list entries included), the sessions and gyms they belong to (two bulk gets), the active gym (for
// the unit the charts use) and, per finished workout, the record sets of each lift by the ONE record
// rule (history.ts recordGroups + lib/records recordSets, exactly what the finish screen reads; each
// reads this exercise's earlier sets). No other exercise's sets and no full workout payloads.
import { recordSets, type SetRecord } from '../lib/records';
import { sameExerciseIds } from '../lib/picker';
import { getActiveGym } from './bootstrap';
import { recordGroups, type PastMemo, type RecordGroup } from './history';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Gym, Session, Unit, WorkoutSet } from './types';

/** One lift of one workout (load kind, bar, gym for machines): its sure sets and its record sets. */
export type LiftPart = { key: string; today: RecordGroup['today']; records: SetRecord[] };

/** A finished (or imported) workout with this exercise in it. */
export type ExerciseSession = {
  session: Session;
  gymName?: string;
  /** Every set of this exercise in it, in logged order: warm ups and unsure sets too (shown, never counted). */
  sets: WorkoutSet[];
  lifts: LiftPart[];
};

/** Oldest first (imported ones, numbered in file order, come before every dated one). */
export type ExerciseLog = { sessions: ExerciseSession[]; unit: Unit };

/** Names an exercise inside one workout (the plan day's names first), as the finish screen does. */
export type Namer = (session: Session) => (exerciseId: string) => string;

export async function readExerciseLog(exerciseId: string, namer: Namer, db: AnyGymDB = defaultDb): Promise<ExerciseLog> {
  const ids = sameExerciseIds(exerciseId);
  const sets = await db.sets.where('exerciseId').anyOf(ids).toArray();
  const active = await getActiveGym(db);
  const sessionIds = [...new Set(sets.map((s) => s.sessionId))];
  const sessions = (await db.sessions.bulkGet(sessionIds)).filter((s): s is Session => !!s && (s.endedAt !== undefined || s.imported));
  const gyms = new Map((await db.gyms.bulkGet([...new Set(sessions.map((s) => s.gymId))])).filter((g): g is Gym => !!g).map((g) => [g.id, g]));
  sessions.sort((a, b) => (a.importSeq ?? a.startedAt) - (b.importSeq ?? b.startedAt));
  const out: ExerciseSession[] = [];
  const memo: PastMemo = new Map();
  for (const session of sessions) {
    const own = sets.filter((s) => s.sessionId === session.id).sort((a, b) => a.order - b.order);
    const groups = await recordGroups(session, own, namer(session), db, memo);
    const gymName = gyms.get(session.gymId)?.name?.trim();
    out.push({
      session,
      ...(gymName ? { gymName } : {}),
      sets: own,
      lifts: groups.map((g) => ({ key: g.key, today: g.today, records: recordSets(g.today, g.before) })),
    });
  }
  const unit = active?.unit ?? gyms.get(sessions[sessions.length - 1]?.gymId ?? '')?.unit ?? 'lb';
  return { sessions: out, unit };
}
