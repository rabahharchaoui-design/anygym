// Changes to a logged set held outside the journal (PLAN 2.0e to 2.0k; the whole story is in mutations.ts):
// in this page's memory, in localStorage (mutationFallback.ts) and in IndexedDB kv. Also the one list of
// what has not landed, the journal's entries and the held copies together.
import { db as defaultDb, type AnyGymDB } from './schema';
import type { JournalEntry } from './types';
import { MUTATION_HELD_PREFIX, MUTATION_SUP_PREFIX } from './workouts';
import { mutationKey } from './mutationNewest';
import { MEMORY_PREFIX, isEntry, phone, readFallback, writeFallback, type KV } from './mutationFallback';

/** Operation times are strictly increasing per database, so two changes never share an order (PLAN 2.0f). */
const lastAts = new WeakMap<AnyGymDB, number>();
export function nextAt(db: AnyGymDB, now: number): number {
  const at = Math.max(now, (lastAts.get(db) ?? -Infinity) + 1);
  lastAts.set(db, at);
  return at;
}

/** Changes whose journal write failed, per database, while the app runs. */
const memories = new WeakMap<AnyGymDB, Map<string, JournalEntry>>();
export const memoryOf = (db: AnyGymDB) => {
  let m = memories.get(db);
  if (!m) memories.set(db, (m = new Map()));
  return m;
};

/** TF1 (bughunt Dec 24 03:06 #1): held copies no store took; only memory has them until saved or given up. */
export const fragile = new WeakMap<AnyGymDB, Set<string>>();

/** True while a change the user made exists only in this page's memory (a reload would lose it). */
export function changesOnlyInMemory(db: AnyGymDB = defaultDb): boolean {
  const ids = fragile.get(db);
  if (!ids) return false;
  const mem = memoryOf(db);
  for (const id of ids) if (!mem.has(id)) ids.delete(id);
  return ids.size > 0;
}

/** Forgets memory and fallback copies matching `drop` (a fallback that cannot be written is left). */
export function forgetLocal(db: AnyGymDB, ls: KV | null, drop: (e: JournalEntry) => boolean): void {
  const mem = memoryOf(db);
  for (const [id, e] of mem) if (drop(e)) mem.delete(id);
  try {
    const list = readFallback(ls);
    const next = list.filter((e) => !drop(e));
    if (next.length !== list.length) writeFallback(ls, next);
  } catch {
    /* the copy stays; a later journaled change of the same set replaces it */
  }
}

export const supKey = (sessionId: string, heldId: string) => `${MUTATION_SUP_PREFIX}${sessionId}:${heldId}`;

const heldKey = (e: JournalEntry) => `${MUTATION_HELD_PREFIX}${e.sessionId}:${e.id}`;

/** The corrections a restore stored durably in IndexedDB (PLAN 2.0i), readable after a restart. */
async function storedHeld(sessionId: string, db: AnyGymDB): Promise<JournalEntry[]> {
  const out: JournalEntry[] = [];
  try {
    for (const row of await db.kv.where('key').startsWith(`${MUTATION_HELD_PREFIX}${sessionId}:`).toArray()) {
      try {
        const e = JSON.parse(row.value ?? '') as unknown;
        if (isEntry(e)) out.push(e);
      } catch {
        /* an unreadable row holds nothing */
      }
    }
  } catch {
    /* IndexedDB unreadable: memory and the fallback still answer */
  }
  return out;
}

/** The rows a restore writes inside its own transaction, so a restored correction survives a restart (PLAN 2.0i). */
export const heldRows = (entries: readonly JournalEntry[]) => entries.map((e) => ({ key: heldKey(e), value: JSON.stringify(e), at: e.at }));

/** forgetLocal, and the durable copies of a restore too. */
export async function forget(db: AnyGymDB, ls: KV | null, drop: (e: JournalEntry) => boolean): Promise<void> {
  forgetLocal(db, ls, drop);
  try {
    for (const e of await allStoredHeld(db)) if (drop(e)) await db.kv.delete(heldKey(e));
  } catch {
    /* the superseded copy is filtered by the markers; Finish clears the rest */
  }
}

async function allStoredHeld(db: AnyGymDB): Promise<JournalEntry[]> {
  const out: JournalEntry[] = [];
  for (const row of await db.kv.where('key').startsWith(MUTATION_HELD_PREFIX).toArray()) {
    try {
      const e = JSON.parse(row.value ?? '') as unknown;
      if (isEntry(e)) out.push(e);
    } catch {
      /* skipped */
    }
  }
  return out;
}

/**
 * This workout's changes that have not landed (failed, cut off by a kill, or never journaled),
 * oldest first: every stored entry, so an explicit discard covers exactly what was shown.
 */
export async function pendingMutations(sessionId: string, db: AnyGymDB = defaultDb, ls: KV | null = phone()): Promise<JournalEntry[]> {
  const stored = (await db.journal.where('sessionId').equals(sessionId).toArray()).filter((j) => !!j.mutation);
  // Held copies a save that landed has superseded (PLAN 2.0j): by receipt, never by comparing clocks,
  // which two tabs can share or run backwards. The receipt was written in that save's transaction.
  const sup = new Set((await db.kv.where('key').startsWith(supKey(sessionId, '')).primaryKeys()).map((k) => String(k).slice(supKey(sessionId, '').length)));
  // A stored change supersedes the held copies registered before it (PLAN 2.0k, `covers`), also
  // before it landed: its receipts are written when it is applied, Retried or discarded.
  for (const j of stored) for (const c of j.covers ?? []) sup.add(c);
  const held = new Map<string, JournalEntry>();
  for (const e of [...(await storedHeld(sessionId, db)), ...readFallback(ls), ...memoryOf(db).values()]) {
    if (e.sessionId === sessionId && !sup.has(e.id)) held.set(e.id, e);
  }
  // Operations are ordered by when they were made; a held copy made in the same instant as a stored
  // one is the later (it only exists because the journal write after it failed).
  const order = (e: JournalEntry) => (e.rev < 0 ? 1 : 0);
  return [...stored, ...held.values()].sort((a, b) => a.at - b.at || order(a) - order(b) || a.rev - b.rev);
}

/**
 * This workout's changes held only in memory or the fallback (their journal write failed), not
 * superseded, oldest first: what a backup carries so they stay retryable after a restore (PLAN 2.0h).
 */
export async function heldMutations(sessionId: string, db: AnyGymDB = defaultDb, ls: KV | null = phone()): Promise<JournalEntry[]> {
  return (await pendingMutations(sessionId, db, ls)).filter((e) => e.id.startsWith(MEMORY_PREFIX));
}

/**
 * Restore (PLAN 2.0h): a backup's held changes are put back, with their ids, times and values, in
 * memory and (when it takes them) the fallback, before Try again or Finish can run. `replace`: the
 * held copies of the replaced data go (no workout was in progress, so none is the user's word).
 * Changes made here after the restore are ordered after them.
 */
export function restoreHeldMutations(entries: readonly JournalEntry[], db: AnyGymDB = defaultDb, ls: KV | null = phone(), replace = false): void {
  const mem = memoryOf(db);
  if (replace) mem.clear();
  for (const e of entries) mem.set(e.id, structuredClone(e));
  lastAts.set(db, Math.max(lastAts.get(db) ?? -Infinity, ...entries.map((e) => e.at)));
  try {
    const ids = new Set(entries.map((e) => e.id));
    const keep = replace ? [] : readFallback(ls).filter((e) => !ids.has(e.id));
    if (replace || entries.length) writeFallback(ls, [...keep, ...entries]);
  } catch {
    /* memory alone holds them for this app run */
  }
}

/** How many changes the user made that did not land: one per set and kind, however many tries. */
export function changeCount(entries: readonly JournalEntry[]): number {
  return new Set(entries.filter((e) => e.mutation).map((e) => mutationKey(e.mutation!))).size;
}
