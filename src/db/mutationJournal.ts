// The writes of a change to a logged set (PLAN 2.0e to 2.0k; the whole story is in mutations.ts): it is
// registered and journaled under the workout's lock, then applied in the transaction that removes its entry.
import type { AnyGymDB } from './schema';
import type { JournalEntry, MutationIntent } from './types';
import { withSessionLock } from './sessionLock';
import { MUTATION_DONE_PREFIX, MUTATION_HELD_PREFIX, MUTATION_REV_PREFIX, WorkoutFinishedError, updateSet, updateSetType } from './workouts';
import { mutationKey, newestPerKey } from './mutationNewest';
import { MEMORY_PREFIX, readFallback, writeFallback, type KV } from './mutationFallback';
import { forget, fragile, heldRows, memoryOf, nextAt, pendingMutations, supKey } from './mutationHeld';
import { saveFreeingRoom } from '../lib/storageFull';
import { operationId } from './operationId';

/**
 * The set is deleted (its tombstone is stored) while a change to it is applied (PLAN 2.0f): the
 * change is not consumed. It stays journaled as a retryable conflict, so Undo of the deletion
 * brings the set back and Try again still writes the correction.
 */
export class MutationConflictError extends Error {
  constructor() {
    super('That set was deleted before the change landed');
    this.name = 'MutationConflictError';
  }
}

/** Before PLAN 2.0e: one entry per set and kind (read as revision 0). */
export const legacyMutationId = (m: MutationIntent): string => `mut:${m.kind}:${m.setId}`;

/** One entry per operation (PLAN 2.0e). */
export const mutationId = (m: MutationIntent, rev: number): string => `${legacyMutationId(m)}:${rev}`;

/** The kv row holding the highest revision handed out for this workout, set and kind. */
const revKey = (sessionId: string, m: MutationIntent) => `${MUTATION_REV_PREFIX}${sessionId}:${mutationKey(m)}`;
/**
 * The supersession marker (PLAN 2.0f): the `at` of the newest change of this set and kind that
 * landed, written in that change's own transaction. A held or fallback copy made at or before it is
 * superseded, whether or not removing the copy itself succeeded, so a stale one is never shown or replayed.
 */
const doneKey = (sessionId: string, key: string) => `${MUTATION_DONE_PREFIX}${sessionId}:${key}`;

/**
 * Writes the change of journal entry `id`, in the same transaction that removes it and every
 * older entry of the same set and kind. Its entry gone means superseded (or discarded): nothing is
 * written. A set that is gone needs nothing any more. A finished workout is never changed
 * (WorkoutFinishedError), and the entry goes too. R10 (2): on a full phone the picture caches are
 * freed once and the same transaction tried once more (lib/storageFull.ts).
 */
export async function apply(id: string, db: AnyGymDB): Promise<boolean> {
  const finished = await saveFreeingRoom(() => db.transaction('rw', [db.sessions, db.sets, db.journal, db.tombstones, db.kv], async () => {
    const entry = await db.journal.get(id);
    const m = entry?.mutation;
    if (!entry || !m) return false;
    const same = (await db.journal.where('sessionId').equals(entry.sessionId).toArray()).filter((j) => j.mutation && mutationKey(j.mutation) === mutationKey(m));
    const older = same.filter((j) => j.rev < entry.rev);
    // The receipts of every held copy these entries cover (PLAN 2.0k), read from the stored entries
    // themselves, so a Retry after a failed apply or a restart writes them too.
    const done = async () => {
      await db.journal.bulkDelete([id, ...older.map((j) => j.id)]);
      await receipts(db, entry.sessionId, entry.id, entry.at, [entry, ...older]);
    };
    // A newer change of the same set and kind is journaled: this one is superseded, and the newer
    // one (landing, or failed and kept for Finish to ask about) is the user's word.
    if (same.some((j) => j.rev > entry.rev)) {
      await done();
      return false;
    }
    const set = await db.sets.get(m.setId);
    // Deleted and still within Undo (or Keep deleted pending): the change is kept, not consumed.
    if (!set && (await db.tombstones.get(m.setId))) throw new MutationConflictError();
    const session = set ? await db.sessions.get(set.sessionId) : undefined;
    if (!set || !session) {
      await done();
      // TF1: no set and no tombstone: deleted for good meanwhile. Nothing is written; the caller says so.
      return set ? false : 'gone';
    }
    if (session.endedAt !== undefined) {
      await done();
      return true;
    }
    if (m.kind === 'edit') await updateSet(m.setId, m.change, db);
    else await updateSetType(m.setId, m.setKind, m.failure, db);
    await done();
    // Landed: the marker that supersedes every copy of this set and kind made up to now.
    const marker = await db.kv.get(doneKey(entry.sessionId, mutationKey(m)));
    if (Number(marker?.value ?? -Infinity) < entry.at) await db.kv.put({ key: doneKey(entry.sessionId, mutationKey(m)), value: String(entry.at), at: entry.at });
    return false;
  }));
  if (finished === true) throw new WorkoutFinishedError();
  return finished === 'gone';
}

/**
 * The supersession receipts of the held copies `entries` cover (PLAN 2.0j, 2.0k), inside the caller's
 * transaction: a copy left in another tab's memory or a fallback that refused cleanup stays superseded.
 */
async function receipts(db: AnyGymDB, sessionId: string, by: string, at: number, entries: readonly JournalEntry[]): Promise<void> {
  for (const heldId of new Set(entries.flatMap((e) => e.covers ?? []))) {
    await db.kv.put({ key: supKey(sessionId, heldId), value: by, at });
    await db.kv.delete(`${MUTATION_HELD_PREFIX}${sessionId}:${heldId}`);
  }
}

/**
 * Journals one operation with a new revision and the held copies it covers (PLAN 2.0k, atomically
 * with it); refused (WorkoutFinishedError) once the workout ended. R10 (2): a full phone frees the
 * picture caches once and tries the same transaction once more.
 */
async function journal(sessionId: string, exerciseId: string, m: MutationIntent, db: AnyGymDB, now: number, covers: readonly string[]): Promise<string> {
  return saveFreeingRoom(() => db.transaction('rw', [db.sessions, db.journal, db.kv], async () => {
    const session = await db.sessions.get(sessionId);
    if (!session || session.endedAt !== undefined) throw new WorkoutFinishedError();
    const key = mutationKey(m);
    const counter = await db.kv.get(revKey(sessionId, m));
    const used = (await db.journal.where('sessionId').equals(sessionId).toArray()).filter((j) => j.mutation && mutationKey(j.mutation) === key).map((j) => j.rev);
    const rev = Math.max(Number(counter?.value ?? 0) || 0, ...used, 0) + 1;
    const id = mutationId(m, rev);
    await db.kv.put({ key: revKey(sessionId, m), value: String(rev), at: now });
    await db.journal.put({ id, sessionId, exerciseId, key, rev, draft: { id, load: null }, at: now, mutation: m, ...(covers.length ? { covers: [...covers] } : {}) });
    return id;
  }));
}

/**
 * Registers and journals one change under the workout's lock (PLAN 2.0j, 2.0k): its held copy is
 * made inside the lock, so it covers exactly the held copies of the same set and kind registered
 * before it. `replaces` (Retry): the held change being tried again; when it is no longer the newest
 * pending change of its set and kind (superseded meanwhile), nothing is registered (null).
 */
export async function register(sessionId: string, exerciseId: string, m: MutationIntent, db: AnyGymDB, requested: number, ls: KV | null, replaces?: string): Promise<{ id: string; covered: string[] } | null> {
  const key = mutationKey(m);
  const mem = memoryOf(db);
  return withSessionLock(sessionId, async () => {
    const pending = await pendingMutations(sessionId, db, ls).catch(() => null);
    if (replaces !== undefined && newestPerKey(pending ?? []).get(key)?.id !== replaces) return null;
    const now = nextAt(db, requested);
    // Held in memory before the journal write starts (PLAN 2.0e): a failure there never loses it.
    const memId = `${MEMORY_PREFIX}${key}:${now}:${operationId()}`;
    // Every held copy of this set and kind visible now was registered before this one: this save
    // supersedes it, whatever the clocks say. The held copy keeps them as its predecessors too
    // (Codex 2.0k #2), in memory, the fallback and IndexedDB, so if its journal write fails as well
    // Retry still knows which correction is the newer one.
    const covered = (pending ?? []).filter((e) => e.id.startsWith(MEMORY_PREFIX) && mutationKey(e.mutation!) === key).map((e) => e.id);
    const held: JournalEntry = { id: memId, sessionId, exerciseId, key, rev: -1, draft: { id: memId, load: null }, at: now, mutation: m, ...(covered.length ? { covers: [...covered] } : {}) };
    mem.set(memId, held);
    try {
      const id = await journal(sessionId, exerciseId, m, db, now, covered);
      mem.delete(memId);
      return { id, covered };
    } catch (err) {
      let ended = err instanceof WorkoutFinishedError;
      if (!ended) ended = (await db.sessions.get(sessionId).catch(() => undefined))?.endedAt !== undefined;
      if (ended) {
        mem.delete(memId);
        throw err instanceof WorkoutFinishedError ? err : new WorkoutFinishedError();
      }
      let durable = false;
      try {
        writeFallback(ls, [...readFallback(ls).filter((e) => e.id !== memId), held]);
        durable = true;
      } catch {
        /* memory (and IndexedDB, below) hold it */
      }
      // localStorage may refuse it too: IndexedDB keeps it across a kill when it can (PLAN 2.0j).
      await db.kv.bulkPut(heldRows([held])).then(() => { durable = true; }, () => undefined);
      if (!durable) {
        const ids = fragile.get(db) ?? new Set<string>();
        fragile.set(db, ids.add(memId));
      }
      // Retry: the old copy goes only once its replacement is durably written, never before.
      if (replaces !== undefined && durable) await forget(db, ls, (x) => x.id === replaces);
      throw err;
    }
  });
}

/** Journaled: the held copies it covers go (a failed removal is harmless: the stored `covers` and the receipts), then it is written. */
export async function settle(r: { id: string; covered: string[] }, db: AnyGymDB, ls: KV | null): Promise<boolean> {
  await forget(db, ls, (e) => r.covered.includes(e.id));
  return apply(r.id, db);
}
