// PLAN SV4 (saving audit item 6): a backup holds every retained edit. Held corrections are read in
// the same snapshot as sets, journals and receipts, so backing up, wiping and restoring never brings
// back an older value: the newest edit is what comes back (after Try again for one still pending),
// exactly once, with the same ids and order counter. Settings "Back up" is the only export path
// (there is no automatic backup in the app): every case goes through exportBackup and the file.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { exportBackup, restoreReplace } from '../backup';
import { logSet, startWorkout } from '../workouts';
import { pendingMutations, retryMutations, saveMutation } from '../mutations';
import type { Load, MutationIntent } from '../types';
import { TABLE_NAMES, parseBackup, serializeBackup } from '../../lib/backup';

const fakeStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
type Phone = ReturnType<typeof fakeStorage>;
const kb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });
const edit = (reps: number, total: number): MutationIntent => ({ kind: 'edit', setId: 'a', change: { reps, load: kb(total) } });

const dbs: AnyGymDB[] = [];
let n = 0;
const fresh = async (name = `anygym-sv4-${n++}`) => {
  const d = new AnyGymDB(name);
  await d.open();
  dbs.push(d);
  return d;
};
beforeEach(() => void (dbs.length = 0));
afterEach(async () => {
  for (const d of dbs) await d.delete().catch(() => undefined);
});

/** Every journal write of `d` is refused (and kv writes too with `kv`), until the returned undo. */
function failJournal(d: AnyGymDB, kv = false): () => void {
  const put = d.journal.put;
  const bulkPut = d.kv.bulkPut;
  (d.journal as unknown as { put: unknown }).put = () => Promise.reject(new Error('synthetic journal failure'));
  if (kv) (d.kv as unknown as { bulkPut: unknown }).bulkPut = () => Promise.reject(new Error('synthetic kv failure'));
  return () => {
    (d.journal as unknown as { put: unknown }).put = put;
    (d.kv as unknown as { bulkPut: unknown }).bulkPut = bulkPut;
  };
}

/** A correction whose journal write fails: held (memory, the phone's fallback, and kv unless `kv`). */
async function retain(d: AnyGymDB, sid: string, m: MutationIntent, phone: Phone | null, at: number, kv = false) {
  const undo = failJournal(d, kv);
  try {
    await expect(saveMutation(sid, 'goblet', m, d, at, phone)).rejects.toThrow('synthetic journal failure');
  } finally {
    undo();
  }
}

/** Runs `during` inside the export, just before its table snapshot (the first read transaction). */
function beforeSnapshot(d: AnyGymDB, during: () => Promise<void>) {
  const orig = d.transaction.bind(d) as (...a: unknown[]) => Promise<unknown>;
  let hit = false;
  (d as unknown as { transaction: unknown }).transaction = async (...args: unknown[]) => {
    if (!hit && args[0] === 'r') {
      hit = true;
      await during();
      // A later commit: the snapshot is provably after the retained edit.
      await logSet({ id: `later-${n++}`, sessionId: (await d.sessions.toArray())[0]!.id, exerciseId: 'goblet', reps: 5, load: kb(20) }, d);
    }
    return orig(...args);
  };
  return () => {
    (d as unknown as { transaction: unknown }).transaction = orig;
    return hit;
  };
}

/** Phone A: a workout in progress with set 'a' logged at 10 reps, 53 lb. */
async function phoneA() {
  const d = await fresh();
  await d.gyms.add(makeGym({ name: 'G', type: 'full', unit: 'lb', isActive: true }, 1));
  const s = await startWorkout((await d.gyms.toArray())[0]!.id, d, 1000);
  await logSet({ id: 'a', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: kb(53) }, d);
  return { d, sid: s.id };
}

/** Back up `from`, wipe, restore the file into a new phone, then restart it (memory is gone). */
async function roundTrip(from: AnyGymDB, phone: Phone | null) {
  const file = serializeBackup(await exportBackup(from, 9_000, phone));
  const parsed = parseBackup(file);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error('backup did not validate');
  const target = await fresh();
  const storage = fakeStorage();
  await restoreReplace(parsed.backup, target, storage);
  target.close();
  const restarted = new AnyGymDB(target.name);
  await restarted.open();
  dbs.push(restarted);
  return { d: restarted, storage, file };
}

/** After Try again: set 'a' has these values, once, and the order counter is what the source had. */
async function expectNewest(d: AnyGymDB, sid: string, storage: Phone, reps: number, total: number, sets: number, counter: number) {
  expect(await retryMutations(sid, d, storage)).toBe(true);
  expect(await pendingMutations(sid, d, storage)).toEqual([]);
  const a = await d.sets.get('a');
  expect([a?.reps, a?.load?.total]).toEqual([reps, total]);
  expect(await d.sets.count()).toBe(sets);
  expect((await d.orderCounters.get(sid))?.next).toBe(counter);
}

describe('SV4: a backup holds every retained edit', () => {
  it('a correction journaled but not landed comes back and lands once', async () => {
    const { d, sid } = await phoneA();
    // The journal write commits; the set write (the next transaction over sets) is refused.
    const orig = d.transaction.bind(d) as (...a: unknown[]) => Promise<unknown>;
    (d as unknown as { transaction: unknown }).transaction = (...args: unknown[]) => {
      const scope = args[1];
      if (args[0] === 'rw' && Array.isArray(scope) && scope.includes(d.sets)) return Promise.reject(new Error('synthetic set failure'));
      return orig(...args);
    };
    await expect(saveMutation(sid, 'goblet', edit(19, 60), d, 2000, null)).rejects.toThrow('synthetic set failure');
    (d as unknown as { transaction: unknown }).transaction = orig;
    const counter = (await d.orderCounters.get(sid))!.next;
    const { d: back, storage } = await roundTrip(d, null);
    await expectNewest(back, sid, storage, 19, 60, 1, counter);
  });

  it('a held correction (journal write failed before the backup) comes back and lands once', async () => {
    const { d, sid } = await phoneA();
    const phone = fakeStorage();
    await retain(d, sid, edit(19, 60), phone, 2000);
    const { d: back, storage } = await roundTrip(d, phone);
    await expectNewest(back, sid, storage, 19, 60, 1, 1);
  });

  it('a correction retained while the export runs, before its snapshot, is in the file', async () => {
    const { d, sid } = await phoneA();
    const phone = fakeStorage();
    const done = beforeSnapshot(d, () => retain(d, sid, edit(19, 60), phone, 2000));
    const { d: back, storage } = await roundTrip(d, phone);
    expect(done()).toBe(true);
    await expectNewest(back, sid, storage, 19, 60, 2, 2);
  });

  it('held only in memory (journal and IndexedDB both refuse) while the export runs: still in the file', async () => {
    const { d, sid } = await phoneA();
    const done = beforeSnapshot(d, () => retain(d, sid, edit(19, 60), null, 2000, true));
    const { d: back, storage } = await roundTrip(d, null);
    expect(done()).toBe(true);
    await expectNewest(back, sid, storage, 19, 60, 2, 2);
  });

  it('an older held correction and a newer one retained during the export: the newer comes back', async () => {
    const { d, sid } = await phoneA();
    const phone = fakeStorage();
    await retain(d, sid, edit(12, 55), phone, 2000);
    const done = beforeSnapshot(d, () => retain(d, sid, edit(19, 60), phone, 3000));
    const { d: back, storage } = await roundTrip(d, phone);
    expect(done()).toBe(true);
    await expectNewest(back, sid, storage, 19, 60, 2, 2);
  });

  it('a retried correction that failed again: the newest try comes back, once', async () => {
    const { d, sid } = await phoneA();
    const phone = fakeStorage();
    await retain(d, sid, edit(12, 55), phone, 2000);
    const undo = failJournal(d);
    expect(await retryMutations(sid, d, phone)).toBe(false);
    await expect(saveMutation(sid, 'goblet', edit(19, 60), d, 3000, phone)).rejects.toThrow('synthetic journal failure');
    undo();
    const { d: back, storage } = await roundTrip(d, phone);
    await expectNewest(back, sid, storage, 19, 60, 1, 1);
  });

  it('restored, then edited again during the next export: the second restore has the newest value', async () => {
    const { d, sid } = await phoneA();
    const phone = fakeStorage();
    await retain(d, sid, edit(12, 55), phone, 2000);
    const first = await roundTrip(d, phone);
    await expectNewest(first.d, sid, first.storage, 12, 55, 1, 1);
    const done = beforeSnapshot(first.d, () => retain(first.d, sid, edit(19, 60), first.storage, Date.now()));
    const second = await roundTrip(first.d, first.storage);
    expect(done()).toBe(true);
    await expectNewest(second.d, sid, second.storage, 19, 60, 2, 2);
  });

  it('a file in the format before SV4 (a held correction, synthetic) still restores exactly', async () => {
    // exportBackup's file with a workout in progress and a held correction; SV4 did not change the format.
    const file = readFileSync(join(__dirname, 'fixtures/sv4-backup-held-correction.json'), 'utf8');
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const raw = JSON.parse(file) as { tables: Record<string, unknown[]>; pendingChanges: unknown[] };
    const d = await fresh();
    const storage = fakeStorage();
    await restoreReplace(parsed.backup, d, storage);
    for (const t of TABLE_NAMES) expect(await d.table(t).toArray()).toEqual(raw.tables[t] ?? []);
    const sid = (raw.tables.sessions![0] as { id: string }).id;
    expect(await pendingMutations(sid, d, storage)).toEqual(raw.pendingChanges);
    await expectNewest(d, sid, storage, 19, 60, 2, 2);
  });
});
