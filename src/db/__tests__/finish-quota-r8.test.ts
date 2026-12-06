// PLAN R8 (1): Finish on a full phone. The picture cache is freed once and Finish tried once more
// (the finished workout wins over cached pictures); still full, Finish fails as before: the workout
// stays open, never saved as finished. The badges awarded after it never break the saved workout.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listBadges } from '../badges';
import { awardOnSave } from '../finishEarned';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { finishWorkout, getActiveSession, logSet, startWorkout } from '../workouts';
import { PICTURE_CACHES } from '../../lib/photoWarm';

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
const bar: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] };
let db: AnyGymDB;
let n = 0;
let deleted: string[] = [];

beforeEach(async () => {
  db = new AnyGymDB(`anygym-finish-quota-r8-${n++}`);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

async function oneSet() {
  const s = await startWorkout('g1', db, 1000);
  await logSet({ id: 'r8-set', sessionId: s.id, exerciseId: 'barbell-back-squat', reps: 5, load: bar, kind: 'work' }, db);
  return s;
}

/** The session write that ends the workout throws storage full `times` times. */
function fullOnEnd(times: number) {
  let left = times;
  db.sessions.hook('updating', (mods) => {
    if ('endedAt' in (mods as object) && left > 0) {
      left--;
      throw quota();
    }
  });
}

describe('Finish on a full phone (PLAN R8 1)', () => {
  it('storage full once: pictures go, the workout is saved as finished', async () => {
    const s = await oneSet();
    fullOnEnd(1);
    await expect(finishWorkout(s.id, db, 5000, undefined, undefined, null)).resolves.toMatchObject({ saved: true, sets: 1 });
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await db.sessions.get(s.id))?.endedAt).toBe(5000);
    expect(await getActiveSession(db)).toBeUndefined();
  });

  it('still full after freeing: the honest error, the workout stays open and unchanged', async () => {
    const s = await oneSet();
    const before = await db.sessions.get(s.id);
    fullOnEnd(2);
    await expect(finishWorkout(s.id, db, 5000, undefined, undefined, null)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await db.sessions.get(s.id)).toEqual(before);
    expect(await db.sets.where('sessionId').equals(s.id).count()).toBe(1);
  });

  it('another error is not retried and frees nothing', async () => {
    const s = await oneSet();
    db.sessions.hook('updating', () => {
      throw new Error('disk');
    });
    await expect(finishWorkout(s.id, db, 5000, undefined, undefined, null)).rejects.toThrow('disk');
    expect(deleted).toEqual([]);
    expect((await db.sessions.get(s.id))?.endedAt).toBeUndefined();
  });

  it('a badge write that finds storage full never hides the saved workout', async () => {
    const s = await oneSet();
    await finishWorkout(s.id, db, 5000, undefined, undefined, null);
    db.badges.hook('creating', () => {
      throw quota();
    });
    await expect(awardOnSave(s.id, db)).resolves.toEqual([]);
    expect((await db.sessions.get(s.id))?.endedAt).toBe(5000);
    expect(await db.sets.where('sessionId').equals(s.id).count()).toBe(1);
    expect(await listBadges(db)).toEqual([]);
  });
});
