import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { deleteSetToken, finishWorkout, logSet, setsOf, startWorkout, UnsavedWritesError } from '../workouts';
import { undoDelete } from '../tombstones';
import { DRAFTS_KEY, type Draft } from '../../lib/drafts';
import { rowKey } from '../../lib/setTable';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`codex-tfa-finish-order-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => { await db.delete(); });

const load = (total: number) => ({ kind: 'single' as const, unit: 'lb' as const, total });

// SPEC 0 and 13.3: a submitted set must not be lost on Finish.
// Audit audit-audit-commits-20261206-4.md finding 1 (fixed in PLAN SV5 A1).
it('refuses Finish when another tab submitted different values under a saved set ID', async () => {
  const session = await startWorkout('g', db, 1000);
  await logSet({ id: 'shared', sessionId: session.id, exerciseId: 'lift', reps: 10, load: load(53), rev: 1 }, db);
  const submitted: Draft = { id: 'shared', load: load(73), reps: 10, type: 'normal', rev: 1, submitted: 1 };
  await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [session.id]: { [rowKey('lift', 0)]: submitted } }), at: 1 });
  expect(await db.journal.count()).toBe(0);
  await expect(finishWorkout(session.id, db, 2000, undefined, undefined, null)).rejects.toBeInstanceOf(UnsavedWritesError);
  expect((await db.sessions.get(session.id))?.endedAt).toBeUndefined();
});

// SPEC 5.1 and 13.3: Undo restores the set and the workout retains the order performed.
// Audit audit-audit-commits-20261206-4.md finding 2 (fixed in PLAN SV5 A2).
it('keeps unique tap order when a failed set is retried before Undo of an earlier deletion', async () => {
  const session = await startWorkout('g', db, 1000);
  const input = (id: string, tappedAt: number) => ({ id, sessionId: session.id, exerciseId: 'lift', reps: 10, load: load(53), tappedAt });
  await logSet(input('A', 1), db);
  const deleted = (await deleteSetToken('A', db, 1100))!;
  const failB = (_primaryKey: unknown, value: { id?: string }) => {
    if (value.id === 'B') throw new Error('injected set write failure');
  };
  db.sets.hook('creating', failB);
  try { await expect(logSet(input('B', 2), db)).rejects.toThrow('injected set write failure'); }
  finally { db.sets.hook('creating').unsubscribe(failB); }
  await logSet(input('C', 3), db);
  await logSet(input('B', 2), db); // Retry lands after C.
  await undoDelete('A', db, deleted.token);
  const sets = await setsOf(session.id, db);
  expect(new Set(sets.map((s) => s.order)).size).toBe(3);
  expect(sets.map((s) => s.id)).toEqual(['A', 'B', 'C']);
});
