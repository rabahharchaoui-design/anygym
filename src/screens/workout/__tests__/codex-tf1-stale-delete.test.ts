import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../../../db/schema';
import { deleteSet, logSet, setsOf, startWorkout } from '../../../db/workouts';
import { bodyweightLoad } from '../../../lib/load';
import { liveRowAdjustments, markDeleted, resetExtraSetsMemory } from '../../../lib/extraSets';
import { deletesFor, disposeDeletes } from '../sessionRecovery';
import { useSetEdits } from '../useSetEdits';

vi.mock('react', () => ({ useState: (initial: unknown) => [initial, () => {}] }));

let db: AnyGymDB;
let sessionId: string;
let toast: any;
beforeEach(async () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) });
  resetExtraSetsMemory();
  db = new AnyGymDB(`tf1-${crypto.randomUUID()}`);
  await db.open();
  sessionId = (await startWorkout('gym', db)).id;
  toast = null;
});
afterEach(async () => {
  disposeDeletes(sessionId);
  await db.delete();
  vi.unstubAllGlobals();
  resetExtraSetsMemory();
});

function edits() {
  return useSetEdits({
    w: { entryOf: () => undefined } as never,
    sessionId, finishing: { current: false }, deletes: deletesFor(sessionId, db),
    setHidden: () => {},
    setToast: (value) => { toast = typeof value === 'function' ? value(toast) : value; },
    notice: () => {},
  });
}

// Jiffy audit #8 (GitHub issue #8), fixed by PLAN SV3: a stale Edit set delete no longer erases
// another tab's dropped-row marker.
it('a stale edit delete keeps the removed row absent after reload and offers no Undo', async () => {
  const set = await logSet({ id: 'set1', sessionId, exerciseId: 'squat', reps: 8, load: bodyweightLoad('lb') }, db);
  markDeleted(sessionId, set.id, set.exerciseId);
  await deleteSet(set.id, db);
  await edits().onDelete(set);
  expect(toast).toBeNull();
  expect(await setsOf(sessionId, db)).toEqual([]);
  resetExtraSetsMemory();
  expect(liveRowAdjustments(sessionId, new Set())).toEqual({ squat: -1 });
});

it('edit delete keeps a blank row; remove row and Undo restore the exact set once', async () => {
  const set = await logSet({ id: 'set1', sessionId, exerciseId: 'squat', reps: 8, load: bodyweightLoad('lb') }, db);
  const edit = edits();
  await edit.onDelete(set);
  expect(liveRowAdjustments(sessionId, new Set())).toEqual({});
  await deletesFor(sessionId, db).undo(set.id);
  expect(await setsOf(sessionId, db)).toEqual([set]);
  await edit.onDelete(set, true);
  resetExtraSetsMemory();
  expect(liveRowAdjustments(sessionId, new Set())).toEqual({ squat: -1 });
  await deletesFor(sessionId, db).undo(set.id);
  const restored = await setsOf(sessionId, db);
  expect(restored).toEqual([set]);
  expect(liveRowAdjustments(sessionId, new Set(restored.map((s) => s.id)))).toEqual({});
});

it('removing a warm up on a normal lift does not remove a planned row', async () => {
  const set = await logSet({ id: 'warm', sessionId, exerciseId: 'squat', reps: 8, kind: 'warmup', load: bodyweightLoad('lb') }, db);
  await edits().onDelete(set, true);
  expect(liveRowAdjustments(sessionId, new Set())).toEqual({});
});

// Jiffy audit #8, fixed by PLAN SV3: a stale row-removing delete leaves the first choice unchanged.
it('a stale Remove set leaves a previously kept blank row alone', async () => {
  const set = await logSet({ id: 'set1', sessionId, exerciseId: 'squat', reps: 8, load: bodyweightLoad('lb') }, db);
  await deleteSet(set.id, db);
  await edits().onDelete(set, true);
  resetExtraSetsMemory();
  expect(liveRowAdjustments(sessionId, new Set())).toEqual({});
  expect(toast).toBeNull();
});
