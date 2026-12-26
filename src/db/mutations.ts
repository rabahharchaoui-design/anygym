// Changes to logged sets, durable like Log set (PLAN 2.0c, SPEC 13.3): an Edit set save or a set
// type change is journaled (db.journal, `mutation`) with the values it writes BEFORE the write
// starts, and the write's own transaction removes it. One that failed, or was cut off by an app
// kill, stays: Finish refuses until it is retried (with the same values) or explicitly given up.
//
// PLAN 2.0e: one journal entry per operation, never one shared per set:
//   - its id is `mut:<kind>:<setId>:<rev>`; `rev` is allocated in the journal write's own
//     transaction (a per workout, set and kind counter in db.kv, above every entry still stored), so
//     two tabs never get the same one. An entry from before 2.0e (`mut:<kind>:<setId>`) is rev 0;
//   - the journal write checks the workout is in progress in the same transaction, so nothing is
//     journaled after Finish committed (and Finish refuses while an entry is stored, workouts.ts);
//   - applying reads its own entry inside the write's transaction: gone (a newer change of the same
//     set and kind landed, or the user discarded it), or a newer entry of the same set and kind
//     stored, means superseded: nothing is written. A change that lands removes its own entry and
//     every older one of the same set and kind, never a newer one, so an older completion can never
//     erase (or overwrite) a newer change that failed;
//   - when the journal write itself fails, the change is kept in session memory and, as a durable
//     fallback, in localStorage and (PLAN 2.0j) IndexedDB kv: Finish still sees it and offers Try again
//     (which saves it once) or Finish without it. A later change that journals supersedes the held
//     copies registered before it, by receipt written in its own transaction (never by comparing
//     clocks); registering and Finish share one lock per workout (sessionLock.ts).
//   - PLAN 2.0k: a held copy is made inside that lock, so a save covers only copies registered
//     before it; the ids it covers are stored on its journal entry (`covers`), so every apply, Retry
//     or discard writes their receipts, also after a failed apply or a restart; held ids are UUIDs;
//     Retry of a held copy rechecks under the lock that it is still the newest of its set and kind.
//
// The parts: mutationHeld.ts (the held copies and what is pending), mutationJournal.ts (registering,
// journaling and applying one change); this file is the front door and what the user can do with them.
import { db as defaultDb, type AnyGymDB } from './schema';
import type { MutationIntent } from './types';
import { withSessionLock } from './sessionLock';
import { MUTATION_HELD_PREFIX, MUTATION_REV_PREFIX, SetDeletedError, WorkoutFinishedError } from './workouts';
import { mutationKey, newestPerKey } from './mutationNewest';
import { MEMORY_PREFIX, MUTATION_FALLBACK_KEY, phone, type KV } from './mutationFallback';
import { forget, forgetLocal, pendingMutations, supKey } from './mutationHeld';
import { apply, register, settle } from './mutationJournal';
import { saveFreeingRoom } from '../lib/storageFull';
import { operationId } from './operationId';

export { MUTATION_FALLBACK_KEY, MUTATION_REV_PREFIX, mutationKey, operationId };
export { changeCount, changesOnlyInMemory, heldMutations, heldRows, pendingMutations, restoreHeldMutations } from './mutationHeld';
export { MutationConflictError, legacyMutationId, mutationId } from './mutationJournal';

/**
 * Journals the change, then writes it. Rejects when either fails: when the set write failed the
 * entry stays for Finish to ask about; when the journal write failed nothing was written and the
 * change is held in memory (and the localStorage fallback when it takes it), so Finish still asks.
 */
export async function saveMutation(sessionId: string, exerciseId: string, m: MutationIntent, db: AnyGymDB = defaultDb, requested = Date.now(), ls: KV | null = phone()): Promise<void> {
  const r = await register(sessionId, exerciseId, m, db, requested, ls);
  if ((await settle(r!, db, ls)) && m.kind === 'edit') throw new SetDeletedError();
}

/**
 * "Try again": the newest change of each set and kind once more, with its stored values (older
 * ones of the same set and kind are covered by it). True when none is left. Never rejects.
 */
export async function retryMutations(sessionId: string, db: AnyGymDB = defaultDb, ls: KV | null = phone()): Promise<boolean> {
  try {
    // A round can find a newer change registered meanwhile (it is tried in the next one).
    for (let round = 0; round < 3; round++) {
      const pending = await pendingMutations(sessionId, db, ls);
      if (!pending.length) return true;
      for (const e of newestPerKey(pending).values()) {
        if (e.id.startsWith(MEMORY_PREFIX)) {
          // Never journaled: journaled now (a new revision covering it), then written, but only if it
          // is still the newest of its set and kind under the workout's lock (PLAN 2.0k). If the journal
          // write fails again, the old copy is KEPT (never deleted before a replacement is durable):
          // the new held copy covers it, and both stand for one change.
          const r = await register(sessionId, e.exerciseId, e.mutation!, db, Math.max(Date.now(), e.at + 1), ls, e.id).catch(() => 'failed' as const);
          if (r && r !== 'failed') await settle(r, db, ls).catch(() => undefined);
        } else {
          const ok = await apply(e.id, db).then(
            () => true,
            (err: unknown) => err instanceof WorkoutFinishedError,
          );
          // Landed: the held copies it covers are gone (their receipts were written with it).
          if (ok) forgetLocal(db, ls, (x) => (e.covers ?? []).includes(x.id));
        }
      }
    }
    return (await pendingMutations(sessionId, db, ls)).length === 0;
  } catch {
    return false;
  }
}

/**
 * "Finish without it": the pending changes are given up (the sets keep their saved values). Only
 * `ids` when given (the ones the user was shown), so a change made after that is never dropped.
 */
export async function dropMutations(sessionId: string, db: AnyGymDB = defaultDb, ids?: readonly string[], ls: KV | null = phone()): Promise<void> {
  // Under the workout's lock (PLAN 2.0l), like registering and Finish: a held copy registered meanwhile
  // is either among `list` (and given up only if it was shown) or registered after this discard.
  await withSessionLock(sessionId, async () => {
    const list = await pendingMutations(sessionId, db, ls);
    const covered = new Set(ids ?? list.map((j) => j.id));
    const given = list.filter((j) => covered.has(j.id));
    const stored = given.filter((j) => !j.id.startsWith(MEMORY_PREFIX));
    // Every given up held copy, and the ones each given up change covered (PLAN 2.0l, Codex 1811 #6):
    // receipts in IndexedDB, so a copy left in another tab's memory or a fallback that refused its
    // cleanup stays given up, also after Finish then Undo (Finish keeps the receipts).
    const heldIds = new Set([...given.filter((j) => j.id.startsWith(MEMORY_PREFIX)).map((j) => j.id), ...given.flatMap((j) => j.covers ?? [])]);
    if (stored.length || heldIds.size) {
      // R10 (2): on a full phone the picture caches are freed once and the same write tried once more.
      const write = saveFreeingRoom(() =>
        db.transaction('rw', db.journal, db.kv, async () => {
          await db.journal.bulkDelete(stored.map((j) => j.id));
          const at = Date.now();
          for (const heldId of heldIds) {
            await db.kv.put({ key: supKey(sessionId, heldId), value: 'discarded', at });
            await db.kv.delete(`${MUTATION_HELD_PREFIX}${sessionId}:${heldId}`);
          }
        }),
      );
      // The receipts commit before any copy goes (PLAN 3.2b, Codex 1105 #5): a failed write rejects
      // here, every copy stays, and the caller reports a retryable failure (Finish does not go on).
      await write;
    }
    await forget(db, ls, (e) => e.sessionId === sessionId && (covered.has(e.id) || heldIds.has(e.id)));
  });
}
