// TF1 carry-over 2 (stale edit): an edit of a set that was deleted for good meanwhile (another tab's
// Keep deleted, or Undo timing) used to resolve as saved. It now says so and stores nothing; a
// normal edit stores exactly what it did before, and a set deleted within Undo keeps PLAN 2.0f.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { SetDeletedError, deleteSetToken, logSet, startWorkout } from '../workouts';
import { cancelUndo } from '../tombstones';
import { MutationConflictError, pendingMutations, saveMutation } from '../mutations';

const kb: Load = { kind: 'single', unit: 'lb', total: 53 };
let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`tf1-edit-gone-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => {
  db.close();
  await db.delete();
});

async function oneSet() {
  const s = await startWorkout('g', db, 1000);
  await logSet({ id: 'a', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: kb }, db);
  return s;
}
const edit = (sessionId: string) => saveMutation(sessionId, 'goblet', { kind: 'edit', setId: 'a', change: { reps: 12, load: kb } }, db, Date.now(), null);

it('an edit of a set deleted for good says so and stores nothing', async () => {
  const s = await oneSet();
  const d = (await deleteSetToken('a', db))!;
  await cancelUndo('a', db, s.id, d.token);
  const err = await edit(s.id).then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(SetDeletedError);
  expect((err as Error).message).toBe('That set was deleted. Your edit was not saved.');
  expect(await db.sets.get('a')).toBeUndefined();
  expect(await db.tombstones.get('a')).toBeUndefined();
  expect(await pendingMutations(s.id, db, null)).toEqual([]);
});

it('a normal edit stores its values as before', async () => {
  const s = await oneSet();
  await edit(s.id);
  expect((await db.sets.get('a'))?.reps).toBe(12);
  expect(await pendingMutations(s.id, db, null)).toEqual([]);
});

it('a set deleted within Undo keeps the 2.0f conflict (the change stays for Undo and Try again)', async () => {
  const s = await oneSet();
  await deleteSetToken('a', db);
  await expect(edit(s.id)).rejects.toBeInstanceOf(MutationConflictError);
  expect(await pendingMutations(s.id, db, null)).toHaveLength(1);
});
