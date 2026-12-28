// PLAN 3.5g: an abandoned workout with nothing in it never takes over Today. Discard beside Resume
// deletes it, only while it is still active with no set logged, no deleted set waiting for its Undo
// and no write pending; Undo puts it back exactly as it was (no confirm dialog, SPEC 13.1).
// PLAN SV3 (saving audit 1126 #4): a failed Log another tab left in the durable drafts row also keeps
// it (checked in the Discard transaction), and Undo puts back the workout, its order counter and its
// drafts in ONE transaction, so it reports success only once all three are stored.
import { durableRow } from '../lib/durable';
import { DRAFTS_KEY, parseStore } from '../lib/draftStore';
import type { Draft } from '../lib/draftTypes';
import { cancelKey } from './rowReceipts';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { OrderCounter, Session, Submission } from './types';

/** `receipts`: the Log receipts of sets deleted for good (left out when there are none). */
export type Discarded = { session: Session; counter: OrderCounter | undefined; receipts?: Submission[] };

/**
 * The ids of this workout's failed Logs held in the durable drafts row (any tab's): marked submitted
 * and not given up (no stored cancellation). Runs inside the caller's transaction when it has one.
 */
export async function unsentLogs(sessionId: string, db: AnyGymDB = defaultDb): Promise<string[]> {
  const rows = parseStore((await db.kv.get(DRAFTS_KEY))?.value)[sessionId] ?? {};
  const out: string[] = [];
  for (const d of Object.values(rows)) {
    if (!d || typeof d !== 'object' || d.submitted === undefined || typeof d.id !== 'string') continue;
    if (!(await db.kv.get(cancelKey(sessionId, d.id)))) out.push(d.id);
  }
  return out;
}

/**
 * Deletes the empty workout and returns what Undo needs, or null when it is not empty (or gone).
 * A Log receipt alone never keeps it: a set is saved in one transaction with its receipt, so with no
 * set and no stored delete left, the receipt belongs to a set that was deleted for good. A set logged
 * by another copy of the app is in `sets`, and one it deleted and may still undo in `tombstones`.
 */
export async function discardEmptyWorkout(sessionId: string, db: AnyGymDB = defaultDb): Promise<Discarded | null> {
  return db.transaction('rw', [db.sessions, db.sets, db.tombstones, db.journal, db.submissions, db.orderCounters, db.kv], async () => {
    const session = await db.sessions.get(sessionId);
    if (!session || session.endedAt !== undefined || session.imported) return null;
    const busy = [db.sets, db.tombstones, db.journal].map((t) => t.where('sessionId').equals(sessionId).count());
    if ((await Promise.all(busy)).some((n) => n > 0)) return null;
    if ((await unsentLogs(sessionId, db)).length) return null;
    const counter = await db.orderCounters.get(sessionId);
    await db.sessions.delete(sessionId);
    await db.orderCounters.delete(sessionId);
    const receipts = await db.submissions.where('sessionId').equals(sessionId).toArray();
    if (!receipts.length) return { session, counter };
    await db.submissions.where('sessionId').equals(sessionId).delete();
    return { session, counter, receipts };
  });
}

/**
 * Undo: the workout comes back, unless another one was started meanwhile (then false). `drafts`
 * (row key -> draft, as the workout had them) go into the durable drafts row in the same
 * transaction: true means the workout, its counter and its drafts are all stored. Rejects when the
 * transaction failed; then nothing of it was written.
 */
export async function undoDiscard(d: Discarded, db: AnyGymDB = defaultDb, drafts?: ReadonlyMap<string, Draft>): Promise<boolean> {
  return db.transaction('rw', db.sessions, db.orderCounters, db.submissions, db.kv, async () => {
    const other = await db.sessions.filter((s) => s.endedAt === undefined && !s.imported).count();
    if (other > 0) return false;
    await db.sessions.put(d.session);
    if (d.counter) await db.orderCounters.put(d.counter);
    if (d.receipts) await db.submissions.bulkPut(d.receipts);
    if (drafts?.size) {
      const store = parseStore((await db.kv.get(DRAFTS_KEY))?.value);
      store[d.session.id] = { ...(store[d.session.id] ?? {}), ...Object.fromEntries(drafts) };
      await db.kv.put(durableRow(DRAFTS_KEY, JSON.stringify(store)));
    }
    return true;
  });
}
