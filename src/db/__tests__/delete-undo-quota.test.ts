// A full phone, whose last free space the cached pictures hold: deleting a set, its Undo, "Keep it
// deleted" and Undo on "Workout saved" free the pictures once and run their whole transaction once
// more. Still full, or another error: the same error as before and nothing half written. A refusal
// (the workout is over, the set is back) is never tried again.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { SetIsBackError, cancelUndo, recoverDeletes, undoDelete } from '../tombstones';
import { WorkoutFinishedError, deleteSetToken, finishWorkout, getActiveSession, logSet, reopenWorkoutWithPending, startWorkout } from '../workouts';
import { restoredKey } from '../workoutKeys';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { failWrites } from './failWrites';

const kb: Load = { kind: 'single', unit: 'lb', total: 53 };
let n = 0;
let db: AnyGymDB;
let freed: string[] = [];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-delete-undo-quota-${n++}`);
  await db.open();
  freed = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (freed.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

/** Everything these writes can touch, to prove a failed one left nothing behind. */
const stored = async () => ({
  sessions: await db.sessions.toArray(),
  sets: await db.sets.toArray(),
  tombstones: await db.tombstones.toArray(),
  counters: await db.orderCounters.toArray(),
  plan: await db.planState.toArray(),
  kv: await db.kv.toArray(),
});

async function twoSets() {
  const s = await startWorkout('g', db, 1000);
  for (const id of ['a', 'b']) await logSet({ id, sessionId: s.id, exerciseId: 'goblet', reps: 10, load: kb }, db);
  return { s, set: (await db.sets.get('b'))! };
}
async function oneDeleted() {
  const { s, set } = await twoSets();
  return { s, set, token: (await deleteSetToken('b', db, 2000))!.token };
}

describe('Delete a set on a full phone', () => {
  it('storage full once: pictures go, the set is deleted, its one delete record is stored', async () => {
    const { set } = await twoSets();
    const tries = failWrites(db.tombstones, 'creating', 1);
    const gone = await deleteSetToken('b', db, 2000);
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect(gone?.set).toEqual(set);
    expect((await db.sets.toArray()).map((x) => x.id)).toEqual(['a']);
    expect(await db.tombstones.toArray()).toMatchObject([{ id: 'b', set, token: gone?.token }]);
  });

  it('still full: the same error, the set stays', async () => {
    await twoSets();
    const before = await stored();
    const tries = failWrites(db.tombstones, 'creating');
    await expect(deleteSetToken('b', db, 2000)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await stored()).toEqual(before);
  });

  it('another error, or a finished workout: tried once, nothing freed', async () => {
    const { s } = await twoSets();
    const tries = failWrites(db.tombstones, 'creating', 1, () => new Error('disk'));
    await expect(deleteSetToken('b', db, 2000)).rejects.toThrow('disk');
    expect(tries()).toBe(1);
    await finishWorkout(s.id, db, 3000);
    await expect(deleteSetToken('b', db, 4000)).rejects.toBeInstanceOf(WorkoutFinishedError);
    expect(freed).toEqual([]);
  });
});

describe('Undo of a delete on a full phone', () => {
  it.each([
    ['the accepted mark', () => failWrites(db.tombstones, 'updating', 1)],
    ['the set', () => failWrites(db.sets, 'creating', 1)],
    ['the last write', () => failWrites(db.kv, 'creating', 1)],
  ])('storage full once at %s: pictures go, the set is back once, as it was', async (_at, arm) => {
    const { s, set, token } = await oneDeleted();
    const tries = arm();
    await expect(undoDelete('b', db, token, true)).resolves.toEqual(set);
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect((await db.sets.toArray()).map((x) => x.id)).toEqual(['a', 'b']);
    expect(await db.sets.get('b')).toEqual(set);
    expect(await db.tombstones.count()).toBe(0);
    expect((await db.kv.get(restoredKey(s.id, 'b')))?.value).toBe(token);
    await expect(finishWorkout(s.id, db, 5000, undefined, new Map())).resolves.toMatchObject({ saved: true, sets: 2 });
  });

  it('still full: the same error, the asked for Undo stays stored', async () => {
    const { token } = await oneDeleted();
    const tries = failWrites(db.sets, 'creating');
    await expect(undoDelete('b', db, token, true)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await db.sets.get('b')).toBeUndefined();
    expect(await db.tombstones.toArray()).toMatchObject([{ id: 'b', undo: true, token }]);
  });

  it('a finished workout refuses it at once', async () => {
    const { s, token } = await oneDeleted();
    await db.sessions.update(s.id, { endedAt: 3000 });
    await expect(undoDelete('b', db, token, true)).rejects.toBeInstanceOf(WorkoutFinishedError);
    expect(freed).toEqual([]);
  });

  it('an accepted Undo is put back at the next start too', async () => {
    const { s, set, token } = await oneDeleted();
    await db.tombstones.update('b', { undo: true, token });
    failWrites(db.sets, 'creating', 1);
    await expect(recoverDeletes(s.id, db)).resolves.toEqual({ restored: ['b'], expired: [], failed: [] });
    expect(await db.sets.get('b')).toEqual(set);
  });
});

describe('Keep it deleted on a full phone', () => {
  it('storage full once: pictures go, the delete record goes, Finish goes on with one set', async () => {
    const { s, token } = await oneDeleted();
    const tries = failWrites(db.tombstones, 'deleting', 1);
    await cancelUndo('b', db, s.id, token, true);
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect(await db.tombstones.count()).toBe(0);
    await expect(finishWorkout(s.id, db, 5000, undefined, new Map())).resolves.toMatchObject({ saved: true, sets: 1 });
  });

  it('a set put back from that delete is taken out again, storage full once', async () => {
    const { s, token } = await oneDeleted();
    await undoDelete('b', db, token, true);
    const tries = failWrites(db.sets, 'deleting', 1);
    await cancelUndo('b', db, s.id, token, true);
    expect(tries()).toBe(2);
    expect((await db.sets.toArray()).map((x) => x.id)).toEqual(['a']);
    expect(await db.kv.get(restoredKey(s.id, 'b'))).toBeUndefined();
  });

  it('still full: the same error, nothing changed', async () => {
    const { s, token } = await oneDeleted();
    const before = await stored();
    const tries = failWrites(db.tombstones, 'deleting');
    await expect(cancelUndo('b', db, s.id, token, true)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await stored()).toEqual(before);
  });

  it('a set the person brought back since is refused at once', async () => {
    const { s, token } = await oneDeleted();
    await undoDelete('b', db, token, true);
    await expect(cancelUndo('b', db, s.id, token, true, true)).rejects.toBeInstanceOf(SetIsBackError);
    expect(freed).toEqual([]);
    expect(await db.sets.count()).toBe(2);
  });
});

describe('Undo on "Workout saved" on a full phone', () => {
  const pending = { drafts: '{"x":1}', extra: null, rest: null };
  async function finished() {
    const { s } = await twoSets();
    await db.planState.put({ id: 'active', planId: 'five-day-split', startedAt: 1, nextDayIndex: 2, weekIndex: 0, doneDays: [] });
    await finishWorkout(s.id, db, 3000, pending);
    return s;
  }

  it('storage full once at the last write: pictures go, the workout is open with its rows and sets', async () => {
    const s = await finished();
    const tries = failWrites(db.kv, 'creating', 1);
    await expect(reopenWorkoutWithPending(s.id, undefined, db)).resolves.toEqual({ ok: true, pending });
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect((await getActiveSession(db))?.id).toBe(s.id);
    expect(await db.sets.count()).toBe(2);
    expect((await db.kv.toArray()).filter((r) => r.value === pending.drafts)).toHaveLength(1);
  });

  it('still full: the same error, the workout stays saved and can still be undone', async () => {
    const s = await finished();
    const before = await stored();
    const tries = failWrites(db.sessions, 'updating');
    await expect(reopenWorkoutWithPending(s.id, undefined, db)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await stored()).toEqual(before);
  });

  it('another workout started since: refused at once', async () => {
    const s = await finished();
    await startWorkout('g', db, 4000);
    await expect(reopenWorkoutWithPending(s.id, undefined, db)).resolves.toEqual({ ok: false, pending: null });
    expect(freed).toEqual([]);
  });
});
