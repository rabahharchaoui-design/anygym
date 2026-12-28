// Discard an empty workout from Today, with Undo (PLAN 3.5g). Split from TodayScreen so the whole
// sequence (the database part and the drafts) is tested as one.
// PLAN SV3 (saving audit 1126 #4): never while a write of the workout is unresolved: a Log or a
// change still saving (the log queue), or one that failed and was not given up (its row still says
// Try again, or the change is held). Undo stores the workout, its counter and its drafts in one
// transaction (db/discard.ts undoDiscard) and resolves true only after it committed.
import { discardEmptyWorkout, openDeletes, undoDiscard, unsentLogs, type Discarded, type Over } from '../db/discard';
import { pendingMutations } from '../db/mutations';
import { db as defaultDb, type AnyGymDB } from '../db/schema';
import { clearSessionDrafts, sessionDrafts, writeDrafts } from '../lib/drafts';
import { logQueue } from '../lib/logQueue';
import { failedRows } from '../screens/workout/rowLog';

/** `over`: deletes known to be over, which do not keep the workout (deletedAnswers.ts deletedToAsk). */
export type DiscardDeps = { db?: AnyGymDB; over?: Over };

/**
 * Why Discard is refused right now: a write still saving, one that failed and waits for Try again, a deleted
 * set whose stored delete is not settled (its question comes first, screens/workout/deletedAnswers.ts), or null.
 */
export async function discardBlocker(sessionId: string, deps: DiscardDeps = {}): Promise<'saving' | 'failed' | 'deleted' | null> {
  const db = deps.db ?? defaultDb;
  if (logQueue.busy(sessionId)) return 'saving';
  if ((await failedRows(sessionId, { db })).length) return 'failed';
  if ((await pendingMutations(sessionId, db)).length) return 'failed';
  if ((await unsentLogs(sessionId, db)).length) return 'failed';
  const deleted = (await openDeletes(sessionId, db, deps.over)).length;
  // Checked again last: a write that started while the reads above ran.
  return logQueue.busy(sessionId) ? 'saving' : deleted ? 'deleted' : null;
}

/** After a refused Discard, what to say about it: 'over' (finished or discarded by another copy), a blocker, 'sets', or 'again' (settled meanwhile). */
export async function discardRefusal(sessionId: string, deps: DiscardDeps = {}): Promise<'over' | 'saving' | 'failed' | 'deleted' | 'sets' | 'again'> {
  const db = deps.db ?? defaultDb;
  const session = await db.sessions.get(sessionId);
  if (!session || session.endedAt !== undefined) return 'over';
  return (await discardBlocker(sessionId, deps)) ?? ((await db.sets.where('sessionId').equals(sessionId).count()) ? 'sets' : 'again');
}

/**
 * Discards the empty workout; null when it is not empty, gone, or a write is unresolved
 * (discardBlocker says which). Else its Undo: false when another workout started meanwhile; rejects
 * when its write failed (nothing came back, Undo can be tried again). The workout's pending rows
 * (picks not logged yet) go with it and come back with the Undo exactly as they were (PLAN 3.6w).
 */
export async function discardWorkout(sessionId: string, deps: DiscardDeps = {}): Promise<{ undo: () => Promise<boolean> } | null> {
  if (await discardBlocker(sessionId, deps)) return null;
  const d: Discarded | null = await discardEmptyWorkout(sessionId, deps.db, deps.over);
  if (!d) return null;
  const rows = sessionDrafts(sessionId);
  clearSessionDrafts(sessionId);
  return {
    undo: async () => {
      if (!(await undoDiscard(d, deps.db, rows))) return false;
      // Already durable with the workout; now the live copy (memory and localStorage) shows them.
      if (rows.size) writeDrafts(sessionId, rows);
      return true;
    },
  };
}
