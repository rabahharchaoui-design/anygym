// A full phone in the middle of a workout: swapping an exercise, its Undo, "always use", how it is loaded,
// its bar, effort, rest, note, order and Remove, and the coach's changes all make their own room.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyChanges, effortOf, saveEffort, setAutoLevelUp, undoApplied, undoChange } from '../coach';
import { saveBarChoice, saveExerciseNote, saveExerciseRest, saveExerciseRestOff, saveLoadType } from '../exerciseSettings';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import { SwapPendingError, SwapUndoStaleError, setAlwaysUse, stopAlways, swapExercise, undoSwap } from '../swaps';
import { ANY_GYM, type Load } from '../types';
import { WorkoutFinishedError, finishWorkout, logSet, removeExercise, setExerciseOrder, startPlanDay } from '../workouts';
import type { PlannedChange } from '../../lib/coach';
import { freedPictures, fullPhoneCases, watchPictures } from './fullPhone';

const PLAN = 'five-day-split';
const SQUAT = 'barbell-back-squat';
const bar: Load = { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] };
const change: PlannedChange = { key: `${SQUAT}|barbell|lb`, exerciseId: SQUAT, name: 'Barbell Back Squat', loadKind: 'barbell', reason: 'All sets done', unit: 'lb', from: 185, to: 190, fromText: '185 lb', toText: '190 lb', source: 'level_up' };
let n = 0;
let db: AnyGymDB;
let gymId: string;
let sid: string;
let ids: string[];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-choices-quota-${n++}`);
  await db.open();
  const gym = makeGym({ name: 'Full', type: 'full', unit: 'lb', isActive: true });
  await db.gyms.add(gym);
  gymId = gym.id;
  const s = await startPlanDay(gymId, PLAN, 0, db, 1000);
  sid = s.id;
  ids = s.exerciseIds!;
  watchPictures();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});
const session = async () => (await db.sessions.get(sid))!;
const setting = (id: string, gym = ANY_GYM) => db.exerciseSettings.get([id, gym]);
const swapped = () => ids.map((id) => (id === ids[0] ? 'front-squat' : id));

fullPhoneCases(() => db, [
  { what: 'Swap', ready: async () => () => swapExercise(sid, ids[0]!, 'front-squat', {}, db), full: (d) => d.sessions, on: 'updating', saved: async () => expect((await session()).exerciseIds).toEqual(swapped()) },
  {
    what: 'Swap and always use it',
    ready: async () => () => swapExercise(sid, ids[0]!, 'front-squat', { always: true }, db),
    full: (d) => d.exerciseSettings,
    on: 'creating',
    saved: async () => {
      expect((await session()).exerciseIds).toEqual(swapped());
      expect((await session()).swaps).toHaveLength(1);
      expect(await setting(ids[0]!)).toMatchObject({ alwaysUse: { [PLAN]: 'front-squat' } });
    },
  },
  {
    what: 'Undo of a swap',
    ready: async () => {
      const receipt = await swapExercise(sid, ids[0]!, 'front-squat', { always: true }, db);
      return () => undoSwap(sid, receipt, db);
    },
    full: (d) => d.exerciseSettings,
    on: 'updating',
    saved: async () => {
      expect((await session()).exerciseIds).toEqual(ids);
      expect((await session()).swaps).toBeUndefined();
      expect((await setting(ids[0]!))?.alwaysUse).toBeUndefined();
    },
  },
  { what: 'Always use this', ready: async () => () => setAlwaysUse(SQUAT, PLAN, 'front-squat', db), full: (d) => d.exerciseSettings, on: 'creating', saved: async () => expect(await setting(SQUAT)).toMatchObject({ alwaysUse: { [PLAN]: 'front-squat' } }) },
  {
    what: 'Stop always using this',
    ready: async () => {
      await setAlwaysUse(SQUAT, PLAN, 'front-squat', db);
      return () => stopAlways(SQUAT, PLAN, db);
    },
    full: (d) => d.exerciseSettings,
    on: 'updating',
    saved: async () => expect((await setting(SQUAT))?.alwaysUse).toBeUndefined(),
  },
  {
    what: 'How it is loaded, changed from a machine to a free weight',
    ready: async () => {
      await saveLoadType('row', gymId, 'stack', db);
      return () => saveLoadType('row', gymId, 'barbell', db);
    },
    full: (d) => d.exerciseSettings,
    on: 'updating',
    saved: async () => {
      expect((await setting('row'))?.loadType).toBe('barbell');
      expect((await setting('row', gymId))?.loadType).toBeUndefined();
    },
  },
  { what: 'The bar', ready: async () => () => saveBarChoice(SQUAT, gymId, 'smith', db, 'olympic'), full: (d) => d.exerciseSettings, on: 'creating', saved: async () => expect(await setting(SQUAT, gymId)).toMatchObject({ barId: 'smith' }) },
  { what: 'Rest', ready: async () => () => saveExerciseRest(SQUAT, 150, db), full: (d) => d.exerciseSettings, on: 'creating', saved: async () => expect(await setting(SQUAT)).toMatchObject({ restSec: 150 }) },
  { what: 'Rest off', ready: async () => () => saveExerciseRestOff(SQUAT, true, db), full: (d) => d.exerciseSettings, on: 'creating', saved: async () => expect(await setting(SQUAT)).toMatchObject({ restOff: true }) },
  { what: 'A note', ready: async () => () => saveExerciseNote(SQUAT, ' seat 4 ', db), full: (d) => d.exerciseSettings, on: 'creating', saved: async () => expect(await setting(SQUAT)).toMatchObject({ note: 'seat 4' }) },
  { what: 'Effort', ready: async () => () => saveEffort(sid, SQUAT, 'hard', db, 5), full: (d) => d.efforts, on: 'creating', saved: async () => expect(await db.efforts.toArray()).toEqual([{ sessionId: sid, exerciseId: SQUAT, effort: 'hard', at: 5 }]) },
  {
    what: 'Effort taken back',
    ready: async () => {
      await saveEffort(sid, SQUAT, 'hard', db, 5);
      return () => saveEffort(sid, SQUAT, null, db);
    },
    full: (d) => d.efforts,
    on: 'deleting',
    saved: async () => expect(await effortOf(sid, SQUAT, db)).toEqual({ effort: null, last: null }),
  },
  { what: 'Reorder', ready: async () => () => setExerciseOrder(sid, [...ids].reverse(), db), full: (d) => d.sessions, on: 'updating', saved: async () => expect((await session()).exerciseIds).toEqual([...ids].reverse()) },
  { what: 'Remove', ready: async () => () => removeExercise(sid, ids[1]!, db), full: (d) => d.sessions, on: 'updating', saved: async () => expect((await session()).exerciseIds).toEqual(ids.filter((id) => id !== ids[1])) },
  {
    what: "The coach's change",
    ready: async () => () => applyChanges('levelup', '2026-11-09', [change], db, 7),
    full: (d) => d.coachCards,
    on: 'creating',
    saved: async () => {
      expect(await db.coachLifts.toArray()).toMatchObject([{ key: change.key, target: { value: 190, setAt: 7 } }]);
      expect(await db.coachChanges.toArray()).toMatchObject([{ to: 190, prevTarget: null }]);
      expect(await db.coachCards.toArray()).toEqual([{ id: 'levelup', state: 'used', at: 7 }]);
    },
  },
  {
    what: "Undo of one coach's change",
    ready: async () => {
      const { records } = await applyChanges('levelup', '2026-11-09', [change], db, 7);
      return () => undoChange(records[0]!.id, db, 9);
    },
    full: (d) => d.coachChanges,
    on: 'updating',
    saved: async () => {
      expect((await db.coachLifts.toArray())[0]!.target).toBeUndefined();
      expect(await db.coachChanges.toArray()).toMatchObject([{ undoneAt: 9 }]);
    },
  },
  {
    what: "Undo of a coach's card",
    ready: async () => {
      const applied = await applyChanges('levelup', '2026-11-09', [change], db, 7);
      return () => undoApplied(applied, db, 9);
    },
    full: (d) => d.coachCards,
    on: 'deleting',
    saved: async () => {
      expect((await db.coachLifts.toArray())[0]!.target).toBeUndefined();
      expect([await db.coachChanges.count(), await db.coachCards.count()]).toEqual([0, 0]);
    },
  },
  { what: 'Auto level up', ready: async () => () => setAutoLevelUp(true, db, 5), full: (d) => d.profile, on: 'creating', saved: async () => expect(await db.profile.toArray()).toMatchObject([{ coach: { autoLevelUp: true, autoIntroAt: 5 } }]) },
]);

describe('a refusal is not a full phone: at once, nothing freed', () => {
  it('a swap with a set still saving, on a finished workout, or undone after a set', async () => {
    await db.journal.put({ id: 'j', sessionId: sid, exerciseId: ids[0]!, at: 1 } as never);
    await expect(swapExercise(sid, ids[0]!, 'front-squat', {}, db)).rejects.toBeInstanceOf(SwapPendingError);
    await db.journal.clear();
    const receipt = await swapExercise(sid, ids[0]!, 'front-squat', {}, db);
    await logSet({ id: 'a', sessionId: sid, exerciseId: 'front-squat', reps: 10, load: bar }, db);
    await expect(undoSwap(sid, receipt, db)).rejects.toBeInstanceOf(SwapUndoStaleError);
    await finishWorkout(sid, db, 5000);
    await expect(swapExercise(sid, ids[1]!, 'leg-press', {}, db)).rejects.toBeInstanceOf(WorkoutFinishedError);
    expect(freedPictures()).toEqual([]);
  });
});
