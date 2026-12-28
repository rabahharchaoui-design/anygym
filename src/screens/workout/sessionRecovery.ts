// Delete and Undo owned by the workout, not by the mounted screen (PLAN 1.7j, SPEC 13.1, 13.3).
// Minimizing the workout unmounts WorkoutScreen; a queue made by the screen would be made again on
// resume and forget an Undo whose write failed, and Finish would then drop its tombstone and lose
// the set for good. One manager per workout lives for the app's lifetime instead: an unresolved
// Undo keeps Finish blocked across unmounts until it is put back or the user cancels it (a stored
// cancellation). Disposed only after the workout finished or was discarded.
// Across a restart (PLAN 1.7k): every Undo stores its intent durably before it is attempted
// (db/undoIntents.ts). Recovery reads those intents, retries them, never expires their tombstones,
// and hands what is still not back to the manager as unresolved, so Finish stays blocked and the
// Undo sheet can retry or cancel it. Recovery and Finish share one readiness promise per workout.
// PLAN 2.0e: a tombstone this app run does not hold (left by an earlier run, whose Undo may have been
// tapped with every store failing) is never expired by time: it comes back as unresolved too, so
// Finish refuses until the user picks Restore or Keep deleted. Each deletion's token is kept, so a
// delayed Undo or expiry never touches a newer deletion of the same set.
// Issue #4: a delete whose window ended in this app run is over: it is cleared, never asked about.
import { db as defaultDb, type AnyGymDB } from '../../db/schema';
import type { WorkoutSet } from '../../db/types';
import { pendingMutations } from '../../db/mutations';
import { SetHasPendingChangesError, WorkoutFinishedError, deleteSetToken } from '../../db/workouts';
import { acceptUndo, cancelUndo, expireDelete, recoverDeletes, undoDelete, type Recovery } from '../../db/tombstones';
import { dropUndoIntent, forgetUndoFallback, intentMatches, readUndoIntentList, rememberUndo } from '../../db/undoIntents';
import { createDeleteUndo, type DeleteUndo } from '../../lib/deleteUndo';
import { UNDO_MS } from '../../lib/undoQueue';

const managers = new Map<string, DeleteUndo<WorkoutSet>>();
const recoveries = new Map<string, { run: Promise<Recovery>; failed: boolean }>();
/** Per workout: the token of each set's latest deletion in this app run (PLAN 2.0e). */
const tokens = new Map<string, Map<string, string>>();
/** Per workout: deleted sets waiting for an answer with no Undo asked for: left by an earlier app run, or still in their window at Finish. */
const leftOver = new Map<string, Set<string>>();

/** Tokens of the deletions made in this app run: kept when the workout lets go of them (a discard and its Undo). */
const madeHere = new Set<string>();

const tokensOf = (sessionId: string) => {
  let t = tokens.get(sessionId);
  if (!t) tokens.set(sessionId, (t = new Map()));
  return t;
};

/** True when this deleted set waits for an answer without an Undo asked for: from an earlier app run (PLAN 2.0e), or held at Finish. */
export function isLeftOver(sessionId: string, setId: string): boolean {
  return leftOver.get(sessionId)?.has(setId) ?? false;
}

/** The intent of an Undo that has nothing left to do (its window was over, or Finish came first). */
async function dropIntent(s: WorkoutSet, db: AnyGymDB, token?: string): Promise<void> {
  await db.transaction('rw', db.kv, () => dropUndoIntent(s.sessionId, s.id, db, token)).catch(() => undefined);
  forgetUndoFallback(s.sessionId, s.id, undefined, token);
}

/** The deletions of this workout the running app holds (set id -> token), for Finish (PLAN 2.0f). */
export function ownedDeletes(sessionId: string): ReadonlyMap<string, string> {
  return tokensOf(sessionId);
}

/** False when this app run deleted the set itself, so the app was not closed since. */
export function maybeClosedSince(sessionId: string, setId: string): boolean {
  const token = tokensOf(sessionId).get(setId);
  return token === undefined || !madeHere.has(token);
}

/**
 * Finish tapped inside a delete's Undo window: Finish drops the stored delete and the toast goes with the
 * screen, so each set still in its window is asked about first, exactly as one an earlier app run left.
 */
export async function holdJustDeleted(sessionId: string): Promise<string[]> {
  const ids = await deletesFor(sessionId).hold();
  if (ids.length) leftOver.set(sessionId, new Set([...(leftOver.get(sessionId) ?? []), ...ids]));
  return ids;
}

/**
 * The person did not finish after all: the held sets are ordinary deletes again, their window a little longer
 * than the toast that offers Undo again. Resolves with those that can still come back (not settled by another copy).
 */
export async function giveBackHeld(sessionId: string, db: AnyGymDB = defaultDb): Promise<string[]> {
  const ids = deletesFor(sessionId).giveBack(UNDO_MS + 1000);
  for (const id of ids) leftOver.get(sessionId)?.delete(id);
  // Could not be read: Undo is offered for all of them, and says so itself if one can no longer come back.
  const stored = await db.tombstones.bulkGet(ids).catch(() => null);
  return !stored ? ids : ids.filter((id, i) => stored[i] !== undefined && stored[i].token === tokensOf(sessionId).get(id));
}

/** The workout's delete and Undo manager: the same one every time the screen mounts. */
export function deletesFor(sessionId: string, db: AnyGymDB = defaultDb): DeleteUndo<WorkoutSet> {
  let m = managers.get(sessionId);
  if (!m) {
    const own = tokensOf(sessionId);
    m = createDeleteUndo<WorkoutSet>({
      remove: async (s) => {
        // A change to this set that is held in memory or the fallback (its journal write failed) also
        // blocks the delete (PLAN 2.0f); journaled ones are checked in the delete's own transaction.
        if ((await pendingMutations(s.sessionId, db)).some((j) => j.mutation?.setId === s.id)) throw new SetHasPendingChangesError();
        const gone = await deleteSetToken(s.id, db);
        // Nothing was deleted (another tab did, PLAN 2.0i): null, so no Undo record is kept for it.
        if (!gone) return null;
        own.set(s.id, gone.token);
        madeHere.add(gone.token);
        return gone.set;
      },
      // The intent is stored first (PLAN 1.7k), then the Undo is stored as accepted before the set
      // is written back (db/tombstones.ts): a failed acceptance still survives a restart.
      restore: async (s) => {
        leftOver.get(sessionId)?.delete(s.id); // asked for now: if it fails, the sheet says so
        const remembered = await rememberUndo(s.sessionId, s.id, db, undefined, own.get(s.id)).then(
          () => true,
          () => false,
        );
        try {
          const back = await undoDelete(s.id, db, own.get(s.id), true);
          if (!back) await dropIntent(s, db, own.get(s.id));
          return back ?? null;
        } catch (err) {
          if (err instanceof WorkoutFinishedError) await dropIntent(s, db, own.get(s.id));
          else if (!remembered) await rememberUndo(s.sessionId, s.id, db, undefined, own.get(s.id)).catch(() => undefined);
          throw err;
        }
      },
      // A group Undo (removing an exercise, PLAN 2.0k): every member's Undo is stored (intent, then
      // acceptance) before any set is written back, so a kill midway restores the rest on restart.
      accept: async (s) => {
        await rememberUndo(s.sessionId, s.id, db, undefined, own.get(s.id)).catch(() => undefined);
        await acceptUndo(s.id, db, own.get(s.id), true);
      },
      expire: (s) => expireDelete(s.id, db, Infinity, own.get(s.id), true),
      // A failed Undo the user gives up on: the set stays deleted (PLAN 1.7i), for sure (1.7k).
      // One left by an earlier app run and brought back in another open copy since stays: this rejects.
      cancel: async (s) => {
        await cancelUndo(s.id, db, s.sessionId, own.get(s.id), true, isLeftOver(sessionId, s.id));
        leftOver.get(sessionId)?.delete(s.id);
      },
    });
    managers.set(sessionId, m);
  }
  return m;
}

async function recoverNow(sessionId: string, db: AnyGymDB, now: number): Promise<Recovery> {
  const m = deletesFor(sessionId, db);
  const intentList = await readUndoIntentList(sessionId, db);
  // An Undo the user asked for whose acceptance never reached the tombstone: accepted now, so the
  // restore below retries it. A failed acceptance is fine: its intent still holds the tombstone.
  // Only for the deletion the intent was made for (PLAN 2.0f).
  for (const x of intentList) await acceptUndo(x.setId, db, x.token, true).catch(() => false);
  const out = await recoverDeletes(sessionId, db, now);
  // Put back by recovery: nothing is left to retry or to cancel ("Keep it deleted" never shows for it).
  for (const id of out.restored) {
    m.resolve(id);
    leftOver.get(sessionId)?.delete(id);
  }
  const left = await db.tombstones.where('sessionId').equals(sessionId).toArray();
  const own = tokensOf(sessionId);
  for (const t of left) {
    // Deleted in this app run, its window over and no Undo asked for: only its clear has not landed yet
    // (deleteUndo tries it again). Over, so never a question (issue #4).
    if (t.token !== undefined && own.get(t.id) === t.token && !m.canUndo(t.id) && !t.undo && !intentMatches(intentList, t.id, t.token)) {
      await expireDelete(t.id, db, Infinity, t.token, true).catch(() => undefined);
      continue;
    }
    // Every held record keeps its deletion's token (PLAN 2.0f), so Restore and Keep deleted from it
    // can never reach a newer deletion.
    if (t.token !== undefined && (t.undo || intentMatches(intentList, t.id, t.token) || !m.canUndo(t.id))) own.set(t.id, t.token);
    // Asked for and still not back: unresolved, so Finish waits and the Undo sheet offers a choice.
    const asked = t.undo || intentMatches(intentList, t.id, t.token);
    if (asked) m.hydrate(t.set);
    else if (!m.canUndo(t.id)) {
      // Not held by this app run (PLAN 2.0e): an earlier run deleted it and may have been asked to
      // undo it with every store failing. Never dropped by time: Restore or Keep deleted decides.
      m.hydrate(t.set);
      const set = leftOver.get(sessionId) ?? new Set<string>();
      set.add(t.id);
      leftOver.set(sessionId, set);
    }
  }
  // An intent whose tombstone is gone (restored, cancelled or cleared): used up.
  for (const x of intentList) {
    const t = left.find((y) => y.id === x.setId);
    if (!t) await dropIntent({ id: x.setId, sessionId } as WorkoutSet, db, x.token);
    else if (x.token !== undefined && t.token !== undefined && x.token !== t.token) await dropIntent(t.set, db, x.token);
  }
  return out;
}

/**
 * Opening the workout (also after an app kill): accepted Undos and stored Undo intents are retried
 * and finished windows cleared, except for an Undo still unresolved (held by this app run or by its
 * stored intent): that record is never expired behind its back. Runs one at a time per workout.
 */
export function recoverSession(sessionId: string, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Recovery> {
  const prev = recoveries.get(sessionId)?.run ?? Promise.resolve();
  const entry = { run: prev.catch(() => undefined).then(() => recoverNow(sessionId, db, now)), failed: false };
  entry.run.catch(() => {
    entry.failed = true;
  });
  recoveries.set(sessionId, entry);
  return entry.run;
}

/**
 * Finish waits for this (PLAN 1.7k): the workout's recovery has run and its unresolved Undos are
 * in the manager. A recovery that failed runs again; rejects when it fails again (Finish refuses).
 */
export async function recoveryReady(sessionId: string, db: AnyGymDB = defaultDb): Promise<Recovery> {
  const last = recoveries.get(sessionId);
  const out = await (last && !last.failed ? last.run : recoverSession(sessionId, db));
  // A read that fails here changes nothing: the question is asked, as before.
  await dropSettled(sessionId, db).catch(() => undefined);
  return out;
}

/** Left over deletes another open copy of the app has settled since (its window ended there, or Undo): nothing to ask (issue #4). */
async function dropSettled(sessionId: string, db: AnyGymDB): Promise<void> {
  const ids = [...(leftOver.get(sessionId) ?? [])];
  const stored = await db.tombstones.bulkGet(ids);
  ids.forEach((id, i) => {
    if (stored[i] && stored[i].token === tokensOf(sessionId).get(id)) return;
    deletesFor(sessionId, db).resolve(id);
    leftOver.get(sessionId)?.delete(id);
  });
}

/** True when a deleted set can no longer come back: neither the set nor its stored delete is there (issue #4). */
export async function undoEnded(setId: string, db: AnyGymDB = defaultDb): Promise<boolean> {
  return !(await db.sets.get(setId)) && !(await db.tombstones.get(setId));
}

/** The workout finished or was discarded: its manager goes. */
export function disposeDeletes(sessionId: string): void {
  managers.delete(sessionId);
  recoveries.delete(sessionId);
  tokens.delete(sessionId);
  leftOver.delete(sessionId);
}

/**
 * The workout was discarded inside a delete's Undo window: this app run lets go of it, timer and all. If the
 * discard is undone, its stored delete is one nobody was asked about, and waits for Bring it back or Keep it deleted.
 */
export function letGoDeletes(sessionId: string): void {
  for (const id of tokensOf(sessionId).keys()) managers.get(sessionId)?.resolve(id);
  disposeDeletes(sessionId);
}
