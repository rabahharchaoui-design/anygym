// PLAN R8 (2): Restore on a full phone. The picture cache is freed once and the restore tried once
// more; still full, the error the sheet shows ("Nothing was changed"). Saved data is sacred: a
// restore that fails half way (here, on the sets after every table was cleared) leaves the
// database exactly as it was, because Replace and Merge are each one transaction.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { finishWorkout, logSet, startWorkout } from '../workouts';
import type { Backup } from '../../lib/backup';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { REST_KEY } from '../../lib/rest';
import { isStorageFull } from '../../lib/storageFull';

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
const bar: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] };
const fakeStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
let db: AnyGymDB;
let n = 0;
let deleted: string[] = [];

beforeEach(async () => {
  db = new AnyGymDB(`anygym-restore-quota-r8-${n++}`);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

async function workout(id: string, at: number, reps: number) {
  const s = await startWorkout('g1', db, at);
  await logSet({ id, sessionId: s.id, exerciseId: 'barbell-back-squat', reps, load: bar, kind: 'work' }, db);
  await finishWorkout(s.id, db, at + 60_000, undefined, undefined, null);
}

/** A backup of one workout, then the phone moves on: a second workout and a gym the file has not. */
async function setUp(): Promise<Backup> {
  await db.gyms.add(makeGym({ name: 'Home', type: 'home', unit: 'lb', isActive: true }, 1000));
  await workout('in-file', 10_000, 5);
  const backup = await exportBackup(db, 20_000, fakeStorage());
  await workout('phone-only', 30_000, 8);
  await db.gyms.add(makeGym({ name: 'Club', type: 'full', unit: 'kg', isActive: false }, 40_000));
  // The file comes from another phone: its workout is not here yet, so Merge has something to add.
  await db.sets.delete('in-file');
  await db.sessions.where('startedAt').equals(10_000).delete();
  return backup;
}

/** Every row of every table, by table name: the database "exactly as it was". */
async function everything(): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const t of db.tables) out[t.name] = await t.toArray();
  return out;
}

/** The sets write throws storage full `times` times (after Replace cleared every table). */
function fullOnSets(times: number) {
  let left = times;
  db.sets.hook('creating', () => {
    if (left > 0) {
      left--;
      throw quota();
    }
  });
}

describe('Restore on a full phone (PLAN R8 2)', () => {
  it('Replace finds storage full once: pictures go, the backup is restored', async () => {
    const backup = await setUp();
    fullOnSets(1);
    await expect(restoreReplace(backup, db, fakeStorage())).resolves.toEqual({ workouts: 1, sets: 1 });
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.toArray()).map((s) => s.id)).toEqual(['in-file']);
  });

  it('Replace still full after freeing: refused, and the database is exactly as before', async () => {
    const backup = await setUp();
    const before = await everything();
    fullOnSets(2);
    await expect(restoreReplace(backup, db, fakeStorage())).rejects.toSatisfy(isStorageFull);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await everything()).toEqual(before);
  });

  it('Replace failing half way for any reason leaves the database exactly as before (one transaction)', async () => {
    const backup = await setUp();
    const before = await everything();
    // Its last write: every table was cleared and written again when this throws.
    const disk = (key: unknown) => {
      if (key === REST_KEY) throw new Error('disk');
    };
    db.kv.hook('creating', disk);
    db.kv.hook('updating', (_mods, key) => disk(key));
    await expect(restoreReplace(backup, db, fakeStorage())).rejects.toThrow('disk');
    expect(deleted).toEqual([]);
    expect(await everything()).toEqual(before);
  });

  it('Merge finds storage full once: pictures go, the missing workout is added', async () => {
    const backup = await setUp();
    fullOnSets(1);
    await expect(restoreMerge(backup, db, fakeStorage())).resolves.toEqual({ workouts: 1, sets: 1 });
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.toArray()).map((s) => s.id).sort()).toEqual(['in-file', 'phone-only']);
  });

  it('Merge still full after freeing: refused, and the database is exactly as before', async () => {
    const backup = await setUp();
    const before = await everything();
    fullOnSets(2);
    await expect(restoreMerge(backup, db, fakeStorage())).rejects.toSatisfy(isStorageFull);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await everything()).toEqual(before);
  });
});
