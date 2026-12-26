// What the row log's modules share (split from rowLog.ts, without behavior change): the seams tests use
// (another database, storage, queue or id maker) and an exercise's pending rows.
import { newId } from '../db/ids';
import { cancelledOf, committedOf, journalOf } from '../db/rowReceipts';
import { db as defaultDb, type AnyGymDB } from '../db/schema';
import { sessionDrafts, type Draft } from '../lib/drafts';
import { logQueue as defaultQueue, type LogQueue } from '../lib/logQueue';
import { slotsOf } from '../lib/setTable';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Seams for tests: another database, storage (null = none), queue or id maker. */
export type Deps = { db?: AnyGymDB; storage?: StorageLike | null; queue?: LogQueue; makeId?: () => string };

export const parts = (d: Deps) => ({ db: d.db ?? defaultDb, queue: d.queue ?? defaultQueue, makeId: d.makeId ?? newId, s: d.storage });

/** drafts.ts takes storage as its last argument; undefined means the phone's own. */
export const storageArg = (deps: Deps): [] | [StorageLike | null] => (deps.storage === undefined ? [] : [deps.storage]);

/** The exercise's pending row drafts by slot. */
export function rowsOf(sessionId: string, exerciseId: string, deps: Deps = {}): Array<Draft | null> {
  return slotsOf(sessionDrafts(sessionId, ...storageArg(deps)), exerciseId);
}

/** What the database holds of a workout's Logs: waiting in the journal, saved, and given up. */
export async function storedLogs(sessionId: string, deps: Deps = {}) {
  const { db } = parts(deps);
  const [journal, committed, cancelled] = await Promise.all([journalOf(sessionId, db), committedOf(sessionId, db), cancelledOf(sessionId, db)]);
  return { journal, committed, cancelled };
}
