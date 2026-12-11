// Open bug Dec 11 (behavior unchanged, a decision for G): Merge leaves a workout already on the phone as
// it is; its result now says how many of the backup's workouts that was, from what Merge already knows.
import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { exportBackup, restoreMerge } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { restoredWords } from '../../lib/restoreWords';

const dbs: AnyGymDB[] = [];
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});
async function phone() {
  const db = new AnyGymDB(`merge-kept-${Math.random()}`);
  dbs.push(db);
  await db.open();
  const gym = makeGym({ name: 'Club', type: 'full', unit: 'lb', isActive: true }, 1);
  await db.gyms.add(gym);
  return { db, gym };
}

it('counts the workouts already here and leaves them as they are', async () => {
  const old = await phone();
  for (const id of ['a', 'b', 'c']) {
    await old.db.sessions.add({ id, gymId: old.gym.id, startedAt: 1000, endedAt: 2000, imported: false });
    await old.db.sets.add({ id: `${id}-1`, sessionId: id, exerciseId: 'bench', order: 0, kind: 'work', uncertain: false, reps: 10 });
  }
  const parsed = parseBackup(serializeBackup(await exportBackup(old.db)));
  if (!parsed.ok) throw new Error(parsed.error);
  const here = await phone();
  for (const id of ['a', 'b']) {
    await here.db.sessions.add({ id, gymId: here.gym.id, startedAt: 1000, endedAt: 2000, imported: false });
    await here.db.sets.add({ id: `${id}-1`, sessionId: id, exerciseId: 'bench', order: 0, kind: 'work', uncertain: false, reps: 8 });
  }
  const result = await restoreMerge(parsed.backup, here.db);
  expect(result).toEqual({ workouts: 1, sets: 1 });
  expect(restoredWords('merge', result.workouts, parsed.backup.tables.sessions.length)).toBe('Restored 1 workout. 2 already here, left as they are');
  // Unchanged behavior: the phone's own sets stay as they were.
  expect((await here.db.sets.get('a-1'))?.reps).toBe(8);
});

it('the words: one kept, none kept, nothing new, and Replace never counts kept', () => {
  expect(restoredWords('merge', 2, 3)).toBe('Restored 2 workouts. 1 already here, left as it is');
  expect(restoredWords('merge', 3, 3)).toBe('Restored 3 workouts');
  expect(restoredWords('merge', 0, 3)).toBe('Nothing new. Every workout is already here.');
  expect(restoredWords('replace', 3, 5)).toBe('Restored 3 workouts');
});
