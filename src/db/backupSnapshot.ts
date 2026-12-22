// The consistent snapshot a backup is made from (SPEC 9.1, PLAN 3.2b, SV4). ONE read transaction over
// every table and db.kv holds the stored records, the supersession and cancellation receipts, the Undo
// intents of the deletions, and the held corrections of the workout in progress (memory, the fallback
// and their IndexedDB rows). IndexedDB starts no later write to these stores until this read ends, so
// a correction that lands, is retried or is superseded can never fall between two reads: it is either
// in the tables (landed, or journaled) or among the held corrections, judged against the same receipts.
import { isActiveSession, TABLE_NAMES, type BackupTables, type TableName } from '../lib/backup';
import { heldMutations } from './mutations';
import type { KV } from './mutationFallback';
import type { AnyGymDB } from './schema';
import type { JournalEntry } from './types';
import { intentMatches, readUndoIntentList } from './undoIntents';
import { LOG_CANCEL_PREFIX, MUTATION_SUP_PREFIX } from './workouts';
import { RUN_LIVE_KEY } from './runs';

export type Snapshot = {
  tables: BackupTables;
  /** The tombstones, an Undo asked for marked as accepted (PLAN 1.7k): what the file carries. */
  tombstones: BackupTables['tombstones'];
  /** `<sessionId>:<draft id>` of the failed Logs the user gave up (PLAN 3.2c). */
  cancelled: Set<string>;
  /** The workout in progress's corrections that did not land and are not superseded, oldest first. */
  held: JournalEntry[];
  /** TF1 decision 12: the run in progress's saved state (written with its row, read with it here). */
  runSnapshot: string | null;
};

export const tablesOf = (db: AnyGymDB) => TABLE_NAMES.map((t) => db.table(t));

/**
 * Every stored record and what the workout in progress still holds, read in one transaction.
 * `ls`: where the held corrections' fallback lives (undefined: localStorage; null: none).
 */
export function readSnapshot(db: AnyGymDB, ls?: KV | null): Promise<Snapshot> {
  return db.transaction('r', [...tablesOf(db), db.kv], async () => {
    const out = {} as Record<TableName, unknown[]>;
    for (const t of TABLE_NAMES) out[t] = await db.table(t).toArray();
    const tables = out as BackupTables;
    const superseded = new Set<string>();
    for (const k of await db.kv.where('key').startsWith(MUTATION_SUP_PREFIX).primaryKeys()) superseded.add(String(k).slice(String(k).indexOf(':', MUTATION_SUP_PREFIX.length) + 1));
    const cancelled = new Set((await db.kv.where('key').startsWith(LOG_CANCEL_PREFIX).primaryKeys()).map((k) => String(k).slice(LOG_CANCEL_PREFIX.length)));
    // An Undo asked for whose acceptance only reached its durable intent (PLAN 1.7k) travels as an
    // accepted Undo: restored elsewhere, it is put back and never expires as a plain delete. Only the
    // intent of this very deletion counts (PLAN 2.0i): an older one never accepts a newer deletion.
    const tombstones = [];
    for (const t of tables.tombstones) {
      const wanted = !t.undo && intentMatches(await readUndoIntentList(t.sessionId, db).catch(() => []), t.id, t.token);
      tombstones.push(wanted ? { ...t, undo: true } : t);
    }
    // Held corrections (PLAN 2.0h, SV4): read here, not before, so one retained while the export ran
    // is in the file. A save in this snapshot that superseded one (its receipt, or the `covers` of a
    // stored change) leaves it out.
    const active = tables.sessions.find(isActiveSession);
    const covered = new Set(tables.journal.flatMap((j) => j.covers ?? []));
    const held = active ? (await heldMutations(active.id, db, ls)).filter((e) => !superseded.has(e.id) && !covered.has(e.id)) : [];
    const runSnapshot = (await db.kv.get(RUN_LIVE_KEY))?.value ?? null;
    return { tables, tombstones, cancelled, held, runSnapshot };
  });
}
