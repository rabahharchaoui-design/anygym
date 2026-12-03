import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { startWorkout, setsOf } from '../workouts';
import { writeDrafts, type Draft } from '../../lib/drafts';
import { STILL_SAVING, createLogQueue, logKey } from '../../lib/logQueue';
import { markSubmitted, pendingRows, slotChanges } from '../../lib/setTable';
import { rowsOf, submitRow, type Deps } from '../../screens/workout/rowLog';

// PLAN SV1, independent review (Dec 4): Replace (swap) while a checked row is queued behind a slow
// write was accepted and the set then landed under the exercise swapped away. Rule: while an exercise
// has a set claimed, queued or running, Replace and Remove of THAT exercise are refused with
// STILL_SAVING (useExerciseMenu, useSwap read logQueue.pending of the exercise). This checks that the
// signal they read holds for the whole window, from before the queued write starts until it landed.

const b135: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] };
let name: string; let db: AnyGymDB; let n = 0;
beforeEach(async () => { name = `anygym-revswap-${n++}`; db = new AnyGymDB(name); await db.open(); });
afterEach(async () => { db.close(); await new AnyGymDB(name).delete(); });
const disk = new Map<string, string>();
const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
let ids = 0; const makeId = () => `sw-${++ids}`;
const draft = (id: string, reps: number): Draft => ({ id, load: b135, plates: [45], reps, rev: 1 });

it('while a checked row is queued behind a slow write, the exercise reads as saving (Replace and Remove refuse) until both sets landed under it', async () => {
  const s = await startWorkout('g', db);
  await db.sessions.put({ ...s, exerciseIds: ['squat'] });
  const d: Deps = { db, storage, queue: createLogQueue(), makeId };
  writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8), draft('b', 9)]), storage);
  const tap = (slot: number) => {
    const before = rowsOf(s.id, 'squat', d);
    const rows = pendingRows({ count: 4, logged: [], progression: undefined, draftOf: (i) => before[i] ?? null, rebuild: (p) => p, carry: () => null, certain: null, defaultType: 'normal' });
    const m = markSubmitted(before, rows, slot, { load: rows[slot]!.load!, reps: rows[slot]!.reps, type: rows[slot]!.type }, makeId);
    writeDrafts(s.id, slotChanges('squat', before, m.slots), storage);
    return m.draft;
  };
  const a = tap(0), b = tap(1);
  let release!: () => void; const gate = new Promise<void>((r) => (release = r));
  // A slow write ahead of them on the same exercise (another row's), held until release.
  const slow = d.queue!.submit(logKey(s.id, 'squat'), 'slow', async () => { await gate; return true; });
  const wa = submitRow(s.id, 'squat', a, d);
  const wb = submitRow(s.id, 'squat', b, d);
  await new Promise((r) => setTimeout(r, 20));
  // Where the review swapped: the squat is still saving, so the screen refuses Replace and Remove.
  expect(d.queue!.pending(logKey(s.id, 'squat'))).toBe(true);
  expect(d.queue!.pending(logKey(s.id, 'lunge'))).toBe(false);
  expect(STILL_SAVING).toBe('Still saving a set. Try again in a moment.');
  release();
  expect(await Promise.all([slow, wa, wb])).toEqual([true, true, true]);
  expect(d.queue!.pending(logKey(s.id, 'squat'))).toBe(false);
  const members = (await db.sessions.get(s.id))!.exerciseIds;
  expect((await setsOf(s.id, db)).every((x) => members?.includes(x.exerciseId))).toBe(true);
  expect(await setsOf(s.id, db)).toHaveLength(2);
});
