// R10 (2): editing a logged set on a full phone. Each write of an edit (its journal entry, the set
// write itself, and "Finish without it") frees the picture caches once and tries once more, so the
// edit wins over cached pictures and Finish is not blocked. Still full: the existing paths, unchanged
// (the entry stays for Finish to ask about). Nothing about what is written, or when, changes.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load, MutationIntent } from '../types';
import { UnsavedWritesError, finishWorkout, logSet, startWorkout } from '../workouts';
import { dropMutations, pendingMutations, saveMutation } from '../mutations';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { isStorageFull } from '../../lib/storageFull';

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
const kb: Load = { kind: 'single', unit: 'lb', total: 53 };
const edit = (reps: number): MutationIntent => ({ kind: 'edit', setId: 'a', change: { reps, load: kb } });

let n = 0;
let db: AnyGymDB;
let deleted: string[] = [];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-mut-quota-r10-${n++}`);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

async function oneSet() {
  const s = await startWorkout('g', db, 1000);
  await logSet({ id: 'a', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: kb }, db);
  return s;
}
/** The next `times` writes of this kind on this table throw (storage full by default). */
function fail(table: 'journal' | 'sets', on: 'creating' | 'updating' | 'deleting', times: number, error: () => Error = quota) {
  let left = times;
  (db[table].hook as unknown as (e: string, f: () => void) => void)(on, () => {
    if (left > 0) {
      left--;
      throw error();
    }
  });
}

describe('Edit a logged set on a full phone (R10 2)', () => {
  it('the journal write finds storage full once: pictures go, the edit lands, Finish goes on', async () => {
    const s = await oneSet();
    fail('journal', 'creating', 1);
    await saveMutation(s.id, 'goblet', edit(8), db, 2000, null);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.get('a'))?.reps).toBe(8);
    expect(await pendingMutations(s.id, db, null)).toEqual([]);
    await finishWorkout(s.id, db, 3000);
    expect((await db.sessions.get(s.id))?.endedAt).toBe(3000);
  });

  it('the set write (apply) finds storage full once: pictures go, the edit lands, nothing is left pending', async () => {
    const s = await oneSet();
    fail('sets', 'updating', 1);
    await saveMutation(s.id, 'goblet', edit(7), db, 2000, null);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.get('a'))?.reps).toBe(7);
    expect(await pendingMutations(s.id, db, null)).toEqual([]);
    await finishWorkout(s.id, db, 3000);
    expect((await db.sessions.get(s.id))?.endedAt).toBe(3000);
  });

  it('the set write still full after freeing: the usual path, the edit stays for Finish to ask about', async () => {
    const s = await oneSet();
    fail('sets', 'updating', 2);
    await expect(saveMutation(s.id, 'goblet', edit(6), db, 2000, null)).rejects.toSatisfy(isStorageFull);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.get('a'))?.reps).toBe(10);
    expect((await pendingMutations(s.id, db, null)).map((e) => e.mutation)).toEqual([edit(6)]);
    await expect(finishWorkout(s.id, db, 3000)).rejects.toBeInstanceOf(UnsavedWritesError);
  });

  it('another error: nothing freed, no retry, the edit stays pending', async () => {
    const s = await oneSet();
    fail('sets', 'updating', 1, () => new Error('disk'));
    await expect(saveMutation(s.id, 'goblet', edit(5), db, 2000, null)).rejects.toThrow('disk');
    expect(deleted).toEqual([]);
    expect(await pendingMutations(s.id, db, null)).toHaveLength(1);
  });

  it('"Finish without it" finds storage full once: pictures go, the edit is given up, Finish goes on', async () => {
    const s = await oneSet();
    fail('sets', 'updating', 1, () => new Error('disk'));
    await expect(saveMutation(s.id, 'goblet', edit(4), db, 2000, null)).rejects.toThrow('disk');
    fail('journal', 'deleting', 1);
    await dropMutations(s.id, db, undefined, null);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await pendingMutations(s.id, db, null)).toEqual([]);
    expect((await db.sets.get('a'))?.reps).toBe(10);
    await finishWorkout(s.id, db, 3000);
    expect((await db.sessions.get(s.id))?.endedAt).toBe(3000);
  });
});
