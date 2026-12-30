// A full phone in the middle of a workout: adding an exercise, putting a removed one back, Discard and
// its Undo, and "Finish without it" free the cached pictures once and are tried once more. Still full:
// the same error as before and nothing changed. A finished workout is refused at once.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { discardEmptyWorkout, undoDiscard } from '../discard';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { WorkoutFinishedError, addExercise, addSuggested, finishWorkout, logSet, removeExercise, restoreExercise, startWorkout } from '../workouts';
import { writeDrafts, type Draft } from '../../lib/drafts';
import { createLogQueue } from '../../lib/logQueue';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { slotChanges } from '../../lib/setTable';
import { discardFailed, failedRows, submitRow, type Deps } from '../../screens/workout/rowLog';
import { failWrites } from './failWrites';

const kb: Load = { kind: 'single', unit: 'lb', total: 53 };
let n = 0;
let db: AnyGymDB;
let sid: string;
let freed: string[] = [];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-workout-edits-quota-${n++}`);
  await db.open();
  sid = (await startWorkout('g', db, 1000)).id;
  freed = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (freed.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});
const session = () => db.sessions.get(sid);

describe.each([
  ['Add exercise', async () => () => addExercise(sid, 'row', db), ['squat', 'goblet', 'row']],
  ['Up next', async () => () => addSuggested(sid, 'row', 90, db), ['squat', 'goblet', 'row']],
  [
    'Undo of a removed exercise',
    async () => {
      const at = await removeExercise(sid, 'squat', db);
      return () => restoreExercise(sid, 'squat', at, db);
    },
    ['squat', 'goblet'],
  ],
] as const)('%s on a full phone', (_what, ready, ids) => {
  beforeEach(async () => {
    await addExercise(sid, 'squat', db);
    await logSet({ id: 'a', sessionId: sid, exerciseId: 'goblet', reps: 10, load: kb }, db);
  });

  it('storage full once: pictures go, it is saved once', async () => {
    const save = await ready();
    const tries = failWrites(db.sessions, 'updating', 1);
    await save();
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect((await session())?.exerciseIds).toEqual(ids);
  });

  it('still full: the same error, the workout as it was', async () => {
    const save = await ready();
    const before = await session();
    const tries = failWrites(db.sessions, 'updating');
    await expect(save()).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await session()).toEqual(before);
  });

  it('a finished workout is refused at once', async () => {
    const save = await ready();
    await finishWorkout(sid, db, 3000);
    await expect(save()).rejects.toBeInstanceOf(WorkoutFinishedError);
    expect(freed).toEqual([]);
  });
});

describe('Discard and its Undo on a full phone', () => {
  it('storage full once each: the workout goes, then comes back as it was', async () => {
    const before = await session();
    const out = failWrites(db.sessions, 'deleting', 1);
    const gone = await discardEmptyWorkout(sid, db);
    expect(out()).toBe(2);
    expect(await db.sessions.count()).toBe(0);
    const back = failWrites(db.sessions, 'creating', 1);
    await expect(undoDiscard(gone!, db)).resolves.toBe(true);
    expect(back()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES, ...PICTURE_CACHES]);
    expect(await db.sessions.toArray()).toEqual([before]);
  });

  it('still full: the same error, nothing changed; the Undo can be tried again', async () => {
    const out = failWrites(db.sessions, 'deleting', 2);
    await expect(discardEmptyWorkout(sid, db)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(out()).toBe(2);
    const gone = await discardEmptyWorkout(sid, db);
    const back = failWrites(db.sessions, 'creating', 2);
    await expect(undoDiscard(gone!, db)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(back()).toBe(2);
    expect(await db.sessions.count()).toBe(0);
    await expect(undoDiscard(gone!, db)).resolves.toBe(true);
  });
});

describe('"Finish without it" for a set that did not save, on a full phone', () => {
  async function unsaved(): Promise<Deps> {
    const disk = new Map<string, string>();
    const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
    const deps: Deps = { db, storage, queue: createLogQueue(), makeId: () => 'fresh' };
    const draft: Draft = { id: 'a', load: kb, reps: 8, rev: 1, submitted: 1 };
    writeDrafts(sid, slotChanges('goblet', [], [draft]), storage);
    failWrites(db.sets, 'creating');
    expect(await submitRow(sid, 'goblet', draft, deps)).toBe(false);
    freed = [];
    return deps;
  }

  it('storage full once: pictures go, the set is given up, nothing is left to ask about', async () => {
    const deps = await unsaved();
    const tries = failWrites(db.kv, 'creating', 1);
    await discardFailed(sid, deps);
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect(await failedRows(sid, deps)).toEqual([]);
    expect(await db.journal.count()).toBe(0);
  });

  it('still full: the same error, the set still waits', async () => {
    const deps = await unsaved();
    const tries = failWrites(db.kv, 'creating');
    await expect(discardFailed(sid, deps)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect((await failedRows(sid, deps)).map((f) => f.draft.id)).toEqual(['a']);
    expect(await db.journal.count()).toBe(1);
  });
});
