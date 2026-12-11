// PLAN SV5 (A2): a set retried after later sets keeps tap order, and never takes the order of a
// deleted set that Undo can still put back. Stored orders are never rewritten.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { deleteSetToken, logSet, setsOf, startWorkout } from '../workouts';
import { undoDelete } from '../tombstones';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`sv5-undo-order-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => { await db.delete(); });

const load = { kind: 'single' as const, unit: 'lb' as const, total: 53 };

async function failOnce(id: string, run: () => Promise<unknown>) {
  const fail = (_k: unknown, value: { id?: string }) => {
    if (value.id === id) throw new Error('injected set write failure');
  };
  db.sets.hook('creating', fail);
  try { await expect(run()).rejects.toThrow('injected set write failure'); }
  finally { db.sets.hook('creating').unsubscribe(fail); }
}

it('keeps every order unique and in tap order when two deleted sets come back after a retry', async () => {
  const s = await startWorkout('g', db, 1000);
  const input = (id: string, tappedAt: number) => ({ id, sessionId: s.id, exerciseId: 'lift', reps: 10, load, tappedAt });
  await logSet(input('A', 1), db);
  await failOnce('B', () => logSet(input('B', 2), db));
  await logSet(input('C', 3), db);
  await logSet(input('D', 4), db);
  const before = new Map((await setsOf(s.id, db)).map((x) => [x.id, x.order]));
  const delA = (await deleteSetToken('A', db, 1100))!;
  const delC = (await deleteSetToken('C', db, 1200))!;
  await logSet(input('B', 2), db); // the retry lands after C and D were tapped
  await undoDelete('C', db, delC.token);
  await undoDelete('A', db, delA.token);
  const sets = await setsOf(s.id, db);
  expect(sets.map((x) => x.id)).toEqual(['A', 'B', 'C', 'D']);
  expect(new Set(sets.map((x) => x.order)).size).toBe(4);
  // Orders already stored never change; Undo puts each set back at its own order.
  for (const x of sets) if (before.has(x.id)) expect(x.order).toBe(before.get(x.id));
});

it('a retry with only a deleted later set before it goes ahead of that set', async () => {
  const s = await startWorkout('g', db, 1000);
  const input = (id: string, tappedAt: number) => ({ id, sessionId: s.id, exerciseId: 'lift', reps: 10, load, tappedAt });
  await failOnce('X', () => logSet(input('X', 1), db));
  await logSet(input('Y', 2), db);
  const delY = (await deleteSetToken('Y', db, 1100))!;
  await logSet(input('X', 1), db);
  await undoDelete('Y', db, delY.token);
  const sets = await setsOf(s.id, db);
  expect(sets.map((x) => x.id)).toEqual(['X', 'Y']);
  expect(new Set(sets.map((x) => x.order)).size).toBe(2);
});

it('a set logged in tap order still goes last (no change)', async () => {
  const s = await startWorkout('g', db, 1000);
  const input = (id: string, tappedAt: number) => ({ id, sessionId: s.id, exerciseId: 'lift', reps: 10, load, tappedAt });
  await logSet(input('A', 1), db);
  await deleteSetToken('A', db, 1100);
  await logSet(input('B', 2), db);
  expect((await setsOf(s.id, db)).map((x) => [x.id, x.order])).toEqual([['B', 1]]);
});
