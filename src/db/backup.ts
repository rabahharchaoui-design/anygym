// Backup and restore against the database (SPEC 9.1, 9.2). The file format and its checks live in
// src/lib/backup.ts. Restores are refused while a workout is in progress, and each runs in ONE
// transaction over every table: if anything throws, nothing changes.
import { version } from '../../package.json';
import { loadPlanRegistry } from './planRegistry';
import { buildBackup, carries, isActiveSession, keyOf, TABLE_NAMES, type Backup, type BackupLive, type BackupTables, type TableName } from '../lib/backup';
import { EXTRA_SETS_KEY, clearExtraSets, extraSetsValue, restoreExtraSets } from '../lib/extraSets';
import { REST_KEY, loadRest, saveRest } from '../lib/rest';
import { DRAFTS_KEY, draftsValue, exportDrafts, replaceDrafts, type DraftsBlob } from '../lib/drafts';
import { durableRow } from '../lib/durable';
import { saveFreeingRoom } from '../lib/storageFull';
import { resetStartDb } from './bootstrap';
import { newId } from './ids';
import { importedHashes } from './importHistory';
import { db as defaultDb, type AnyGymDB } from './schema';
import { UNDO_PREFIX, intentMatches, readUndoIntentList } from './undoIntents';
import { LOG_CANCEL_PREFIX, MUTATION_DONE_PREFIX, MUTATION_HELD_PREFIX, MUTATION_REV_PREFIX, MUTATION_SUP_PREFIX } from './workouts';
import { heldMutations, heldRows, restoreHeldMutations } from './mutations';
import type { Profile } from './types';

export class ActiveWorkoutError extends Error {
  constructor() {
    super('Finish your workout first');
    this.name = 'ActiveWorkoutError';
  }
}

/** PLAN 4.4b (1): a run in progress refuses a restore the same way, in the same words for a run. */
export class ActiveRunError extends ActiveWorkoutError {
  constructor() {
    super();
    this.message = 'Finish your run first';
    this.name = 'ActiveRunError';
  }
}

/** Only finished runs come in from a file: a run open in a backup taken mid run never restores as one in progress. */
const restorable = (t: TableName, rows: unknown[]): unknown[] => (t === 'runs' ? (rows as Array<{ endedAt?: number }>).filter((r) => r.endedAt !== undefined) : rows);

const tablesOf = (db: AnyGymDB) => TABLE_NAMES.map((t) => db.table(t));

/** Where drafts live (undefined: localStorage, through the drafts module's default; tests pass their own). */
type DraftStorage = Parameters<typeof exportDrafts>[0];

/** Every stored record, read in one transaction so the file is a consistent snapshot. */
export async function readTables(db: AnyGymDB = defaultDb): Promise<BackupTables> {
  return (await readSnapshot(db)).tables;
}

/**
 * The tables and, in the same read transaction (PLAN 3.2b), the supersession receipts of held
 * corrections: what a correction captured earlier is judged against, so a newer save that landed
 * between the two reads can never leave the older one in the file.
 */
async function readSnapshot(db: AnyGymDB): Promise<{ tables: BackupTables; superseded: Set<string>; cancelled: Set<string> }> {
  return db.transaction('r', [...tablesOf(db), db.kv], async () => {
    const out = {} as Record<TableName, unknown[]>;
    for (const t of TABLE_NAMES) out[t] = await db.table(t).toArray();
    const superseded = new Set<string>();
    for (const k of await db.kv.where('key').startsWith(MUTATION_SUP_PREFIX).primaryKeys()) superseded.add(String(k).slice(String(k).indexOf(':', MUTATION_SUP_PREFIX.length) + 1));
    // The failed Logs the user gave up (PLAN 3.2c), in the same snapshot: `<sessionId>:<draft id>`.
    const cancelled = new Set((await db.kv.where('key').startsWith(LOG_CANCEL_PREFIX).primaryKeys()).map((k) => String(k).slice(LOG_CANCEL_PREFIX.length)));
    return { tables: out as BackupTables, superseded, cancelled };
  });
}

function withoutCancelled(blob: DraftsBlob, cancelled: ReadonlySet<string>): DraftsBlob {
  if (!cancelled.size) return blob;
  const out: DraftsBlob = {};
  for (const [sid, per] of Object.entries(blob)) {
    out[sid] = Object.fromEntries(
      Object.entries(per).map(([k, d]) => {
        if (d.submitted === undefined || !cancelled.has(`${sid}:${d.id}`)) return [k, d];
        const { submitted: _gone, op: _op, ...rest } = d;
        return [k, { ...rest, id: newId() }];
      }),
    );
  }
  return out;
}

/** The whole backup (SPEC 9.1). */
export async function exportBackup(db: AnyGymDB = defaultDb, now = Date.now(), drafts: DraftStorage = undefined): Promise<Backup> {
  // The snapshot boundary (PLAN 2.0l, Codex 1811 #5): the live state (pending rows, held corrections,
  // rest, added rows) is taken BEFORE the tables. A Log that commits in between and clears its row
  // is then in the tables (its row may be in the drafts too, reconciled against its receipt after a
  // restore), never in neither. Tables first would lose a lift committed between the two reads.
  const captured = exportDrafts(drafts);
  const before = await db.sessions.filter(isActiveSession).first();
  const held = before ? await heldMutations(before.id, db, drafts) : [];
  const live = liveOf(before, drafts);
  const { tables, superseded, cancelled } = await readSnapshot(db);
  // A failed Log discarded while this export ran (PLAN 3.2c) is judged against the snapshot's
  // cancellation receipts: its marked copy is never exported (a restore would offer it for Retry).
  // The values stay, as an ordinary row under a fresh identity, like failedRows heals it.
  const liveDrafts = withoutCancelled(captured, cancelled);
  // An Undo asked for whose acceptance only reached its durable intent (PLAN 1.7k) travels as an
  // accepted Undo: restored elsewhere, it is put back and never expires as a plain delete.
  const marked: BackupTables = { ...tables, tombstones: [] };
  for (const t of tables.tombstones) {
    // Only the intent of this very deletion counts (PLAN 2.0i): an older one never accepts a newer deletion.
    const wanted = !t.undo && intentMatches(await readUndoIntentList(t.sessionId, db).catch(() => []), t.id, t.token);
    marked.tombstones.push(wanted ? { ...t, undo: true } : t);
  }
  const active = tables.sessions.find(isActiveSession);
  // Changes whose journal write failed (PLAN 2.0h): held in memory or the fallback, not in a table.
  // Read before the tables (above); one that landed meanwhile is in the tables too and replays as
  // the same values. Only for the workout still in progress.
  // Captured earlier, so judged against the snapshot (PLAN 3.2b): a correction a save in that snapshot
  // superseded (its receipt, or the `covers` of a stored change) is not exported.
  const covered = new Set(tables.journal.flatMap((j) => j.covers ?? []));
  const pendingChanges = active && active.id === before?.id ? held.filter((e) => !superseded.has(e.id) && !covered.has(e.id)) : [];
  return buildBackup(marked, liveDrafts, version, now, { ...(active && active.id === before?.id ? live : {}), pendingChanges });
}

/** The running rest and added rows of the workout in progress (PLAN 2.0c), as the app holds them. */
function liveOf(active: { id: string } | undefined, kv: DraftStorage): BackupLive {
  if (!active) return {};
  const extra = extraSetsValue(active.id, kv);
  return { rest: loadRest(active.id, kv), extraSets: extra ? (JSON.parse(extra) as BackupLive['extraSets']) : null };
}

/** The rest and added rows of a backup as their durable values (null: none, a removal). */
function liveValues(backup: Backup): { rest: string | null; extra: string | null } {
  return { rest: backup.rest ? JSON.stringify(backup.rest) : null, extra: backup.extraSets ? JSON.stringify(backup.extraSets) : null };
}

/**
 * After a restore committed (its durable rows are written inside it): the running rest and added
 * rows become the live ones, or are cleared so nothing stale of this phone stays (PLAN 2.0c).
 */
function applyLive(backup: Backup, kv: DraftStorage): void {
  saveRest(backup.rest ? { ...backup.rest } : null, kv);
  if (backup.extraSets) restoreExtraSets(JSON.stringify(backup.extraSets), kv);
  else clearExtraSets(kv);
}

async function refuseIfActive(db: AnyGymDB): Promise<void> {
  if ((await db.sessions.filter(isActiveSession).count()) > 0) throw new ActiveWorkoutError();
  if ((await db.runs.filter((r) => r.endedAt === undefined).count()) > 0) throw new ActiveRunError();
}

export type RestoreResult = { workouts: number; sets: number };

/**
 * The restored drafts, stored durably INSIDE the restore transaction (PLAN 1.7i): the IndexedDB
 * copy of anygym-drafts (lib/durable.ts). If it cannot be written the whole restore rolls back;
 * once it committed, localStorage is filled from it (and if localStorage refuses, the next start
 * puts the durable copy back), so a restore never reports success with drafts only in memory.
 */
async function storeDraftsDurably(db: AnyGymDB, blob: DraftsBlob): Promise<void> {
  await db.kv.put(durableRow(DRAFTS_KEY, draftsValue(blob)));
}

/**
 * Replace everything: clear every table, then write the backup's records as they are, and the
 * backup's drafts durably, all in one transaction. localStorage is filled once it committed.
 */
export async function restoreReplace(backup: Backup, db: AnyGymDB = defaultDb, drafts: DraftStorage = undefined): Promise<RestoreResult> {
  // A full phone (PLAN R8 2): the picture cache goes once and the transaction, rolled back whole by
  // the failure, runs once more.
  const result = await saveFreeingRoom(() => db.transaction('rw', [...tablesOf(db), db.kv], async () => {
    await refuseIfActive(db);
    // PLAN 3.6d (audit A7): only what the file carries is replaced. A file from before 3.6d has no
    // coach tables: the phone's accepted targets and effort taps then stay as they are.
    for (const t of TABLE_NAMES) if (carries(backup.tables, t)) await db.table(t).clear();
    // Undo intents of workouts that are gone with the old data (PLAN 1.7k); other kv rows stay.
    await db.kv.where('key').startsWith(UNDO_PREFIX).delete();
    // The change revision counters of the old data (PLAN 2.0e): the restored journal's own revisions count from here.
    await db.kv.where('key').startsWith(MUTATION_REV_PREFIX).delete();
    // And their supersession markers (PLAN 2.0f): a restored held change is never hidden by the old data's.
    await db.kv.where('key').startsWith(MUTATION_DONE_PREFIX).delete();
    await db.kv.where('key').startsWith(MUTATION_HELD_PREFIX).delete();
    await db.kv.where('key').startsWith(MUTATION_SUP_PREFIX).delete();
    await db.kv.where('key').startsWith(LOG_CANCEL_PREFIX).delete();
    for (const t of TABLE_NAMES) {
      const rows = restorable(t, backup.tables[t] ?? []);
      if (rows.length) await db.table(t).bulkAdd(rows);
    }
    await storeDraftsDurably(db, backup.drafts);
    // The held corrections too (PLAN 2.0i), so they survive a restart even when localStorage refuses them.
    await db.kv.bulkPut(heldRows(backup.pendingChanges ?? []));
    // The rest and added rows too (PLAN 2.0c), also as removals: a stale one never stays.
    const live = liveValues(backup);
    await db.kv.put(durableRow(REST_KEY, live.rest));
    await db.kv.put(durableRow(EXTRA_SETS_KEY, live.extra));
    return { workouts: backup.tables.sessions.length, sets: backup.tables.sets.length };
  }));
  replaceDrafts(backup.drafts, drafts);
  applyLive(backup, drafts);
  // Before anything can Try again or Finish (PLAN 2.0h): the backup's held changes are pending here.
  restoreHeldMutations(backup.pendingChanges ?? [], db, drafts, true);
  resetStartDb();
  // PLAN 3.5, 3.5e, 3.6w (1): the restored approvals, then the restored generated plans, are known at
  // once. The restore itself has committed: a failure here is reported by the registry status (Today
  // shows Try again), never by undoing or repeating the restore.
  await loadPlanRegistry(db).catch((e: unknown) => console.warn('AnyGym plans unavailable after restore', e));
  return result;
}

/**
 * The backup's workouts Merge adds: those not on the phone by id, and (PLAN 3.6d, audit A8) for an
 * imported one, not by its content either: an import gives each workout a new id, so the same
 * history imported on both phones would come in twice. Its import hash is what Import itself checks.
 */
async function sessionsToAdd(backup: Backup, db: AnyGymDB): Promise<Set<string>> {
  const hashes = await importedHashes(db);
  const added = new Set<string>();
  for (const s of backup.tables.sessions) {
    if (await db.sessions.get(s.id)) continue;
    if (s.imported && s.importHash) {
      if (hashes.has(s.importHash)) continue;
      hashes.add(s.importHash);
    }
    added.add(s.id);
  }
  return added;
}

/**
 * Merge: adds only what is not on the phone. Workouts, gyms, runs, settings and counters by their
 * key; a workout already here is kept as it is (its sets are never added to or brought back).
 * The plan position, the profile and its photo only when the phone has none. Added gyms come in inactive
 * when the phone already has an active gym.
 */
export async function restoreMerge(backup: Backup, db: AnyGymDB = defaultDb, drafts: DraftStorage = undefined): Promise<RestoreResult> {
  // A full phone (PLAN R8 2): as Replace, the picture cache goes once and the whole merge runs again.
  const result = await saveFreeingRoom(() => db.transaction('rw', [...tablesOf(db), db.kv], async () => {
    await refuseIfActive(db);
    const added = await sessionsToAdd(backup, db);
    let sets = 0;
    for (const t of TABLE_NAMES) {
      const rows = restorable(t, backup.tables[t] ?? []) as Array<Record<string, unknown>>;
      if (rows.length === 0) continue;
      // The phone's own profile, plan position and photo (PLAN YOU1) stay: Merge only fills them when missing.
      if ((t === 'profile' || t === 'planState' || t === 'profilePhoto') && (await db.table(t).count()) > 0) continue;
      const table = db.table(t);
      const have = new Set((await table.toArray()).map((r: Record<string, unknown>) => keyOf(t, r)));
      const perSession = t === 'sets' || t === 'orderCounters' || t === 'submissions' || t === 'tombstones' || t === 'journal' || t === 'efforts';
      let fresh = rows.filter((r) => !have.has(keyOf(t, r)) && (!perSession || added.has(r.sessionId as string)) && (t !== 'sessions' || added.has(r.id as string)));
      // The phone keeps its own active gym: added gyms come in inactive.
      if (t === 'gyms' && (await db.gyms.filter((g) => g.isActive).count()) > 0) fresh = fresh.map((g) => ({ ...g, isActive: false }));
      if (fresh.length) await table.bulkAdd(fresh);
      if (t === 'sets') sets = fresh.length;
    }
    // Drafts of the workouts it added come along (the phone has none for them: they were not
    // here), stored durably in this same transaction (PLAN 1.7i).
    const incoming = Object.entries(backup.drafts).filter(([id]) => added.has(id));
    const next = incoming.length ? { ...exportDrafts(drafts), ...Object.fromEntries(incoming) } : null;
    if (next) await storeDraftsDurably(db, next);
    // The added workout's running rest and added rows (PLAN 2.0c). The phone has no workout in
    // progress (refused above), so they replace whatever stale copy it has.
    await db.kv.bulkPut(heldRows((backup.pendingChanges ?? []).filter((e) => added.has(e.sessionId))));
    const live = (backup.rest && added.has(backup.rest.sessionId)) || (backup.extraSets && added.has(backup.extraSets.sessionId));
    if (live) {
      const v = liveValues(backup);
      await db.kv.put(durableRow(REST_KEY, v.rest));
      await db.kv.put(durableRow(EXTRA_SETS_KEY, v.extra));
    }
    return { workouts: added.size, sets, next, live, added };
  }));
  if (result.next) replaceDrafts(result.next, drafts);
  if (result.live) applyLive(backup, drafts);
  const held = (backup.pendingChanges ?? []).filter((e) => result.added.has(e.sessionId));
  if (held.length) restoreHeldMutations(held, db, drafts);
  resetStartDb();
  // PLAN 3.5, 3.5e, 3.6w (1): approvals first, then the merged generated plans (as after Replace).
  await loadPlanRegistry(db).catch((e: unknown) => console.warn('AnyGym plans unavailable after restore', e));
  return { workouts: result.workouts, sets: result.sets };
}

// ---- profile: last backup and the reminder snooze ----

async function updateProfile(db: AnyGymDB, change: Partial<Profile>, now: number): Promise<void> {
  await db.transaction('rw', db.profile, db.gyms, async () => {
    const had = await db.profile.toCollection().first();
    if (had) {
      await db.profile.update(had.id, change);
      return;
    }
    const gym = (await db.gyms.toArray()).find((g) => g.isActive);
    await db.profile.add({ id: 'me', defaultUnit: gym?.unit ?? 'lb', createdAt: now, ...change });
  });
}

/** A backup went out: when, and which finished workouts it holds (ids only). */
export const recordBackup = (sessionIds: string[], db: AnyGymDB = defaultDb, now = Date.now()) => updateProfile(db, { lastBackupAt: now, backedUpSessionIds: sessionIds }, now);

export const snoozeBackupReminder = (until: number, db: AnyGymDB = defaultDb, now = Date.now()) => updateProfile(db, { backupSnoozeUntil: until }, now);
