// A full phone in the gyms: adding, renaming, equipment, deleting and switching a gym, their Undos, the
// plate colors and the unit all make their own room (setEquipmentWeight: equipment-quota.test.ts).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setGymUnit, setPlateColors, undoGymUnit } from '../equipment';
import { confirmGymEquipment } from '../gymCheck';
import { LastGymError, addGym, deleteGym, setGymDetails, setGymEquipment, undoDeleteGym } from '../gymList';
import { SwitchStaleError, SwitchUndoStaleError, previewGymSwitch, switchGym, undoGymSwitch } from '../gymSwitch';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import type { Gym, Load } from '../types';
import { logSet, startPlanDay } from '../workouts';
import { freedPictures, fullPhoneCases, watchPictures } from './fullPhone';

const bar: Load = { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] };
let n = 0;
let db: AnyGymDB;
let full: Gym;
let hotel: Gym;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-gyms-quota-${n++}`);
  await db.open();
  full = makeGym({ name: 'Full', type: 'full', unit: 'lb', isActive: true }, 1);
  await db.gyms.add(full);
  hotel = await addGym({ preset: 'hotel', name: 'Hotel', unit: 'lb' }, db, 2);
  watchPictures();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});
const gym = async (id: string) => (await db.gyms.get(id))!;
const active = async () => (await db.gyms.toArray()).filter((g) => g.isActive).map((g) => g.id);
/** A workout with one set in progress at the full gym, and the switch to the hotel. */
async function working() {
  const s = await startPlanDay(full.id, 'five-day-split', 0, db, 1000);
  await logSet({ id: 'a', sessionId: s.id, exerciseId: s.exerciseIds![0]!, reps: 10, load: bar }, db);
  const before = (await db.sessions.get(s.id))!;
  const fp = (await previewGymSwitch(hotel.id, db)).workout!.fp;
  return { before, go: () => switchGym(hotel.id, fp, db, 2000) };
}
let before: Awaited<ReturnType<typeof working>>['before'];

fullPhoneCases(() => db, [
  { what: 'Add a gym', ready: async () => () => addGym({ preset: 'home', name: 'Garage', unit: 'kg' }, db, 3), full: (d) => d.gyms, on: 'creating', saved: async () => expect((await db.gyms.orderBy('createdAt').toArray()).map((g) => g.name)).toEqual(['Full', 'Hotel', 'Garage']) },
  { what: 'Name and city', ready: async () => () => setGymDetails(full.id, { name: 'Iron', city: 'Perth' }, db), full: (d) => d.gyms, on: 'updating', saved: async () => expect(await gym(full.id)).toMatchObject({ name: 'Iron', city: 'Perth' }) },
  { what: 'Equipment', ready: async () => () => setGymEquipment(full.id, ['cable_station'], undefined, db), full: (d) => d.gyms, on: 'updating', saved: async () => expect((await gym(full.id)).equipment).toEqual(['cable_station']) },
  { what: 'Looks right', ready: async () => () => confirmGymEquipment(full.id, 77, db), full: (d) => d.gyms, on: 'updating', saved: async () => expect((await gym(full.id)).equipmentCheckedAt).toBe(77) },
  { what: 'Plate colors', ready: async () => () => setPlateColors(full.id, 'color', db), full: (d) => d.gyms, on: 'updating', saved: async () => expect((await gym(full.id)).plateColors).toBe('color') },
  { what: 'lb to kg', ready: async () => () => setGymUnit(full.id, 'kg', db), full: (d) => d.gyms, on: 'updating', saved: async () => expect(await gym(full.id)).toMatchObject({ unit: 'kg', otherUnit: { unit: 'lb' } }) },
  {
    what: 'Undo of lb to kg',
    ready: async () => {
      await setGymUnit(full.id, 'kg', db);
      return () => undoGymUnit(full, db);
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => expect(await gym(full.id)).toEqual(full),
  },
  {
    what: 'Delete the gym in use',
    ready: async () => {
      await switchGym(hotel.id, null, db, 500);
      await db.exerciseSettings.put({ exerciseId: 'row', gymId: hotel.id, loadType: 'stack' });
      return () => deleteGym(hotel.id, db);
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect(await active()).toEqual([full.id]);
      expect([await db.gyms.count(), await db.exerciseSettings.count()]).toEqual([1, 0]);
    },
  },
  {
    what: 'Undo of a deleted gym',
    ready: async () => {
      await switchGym(hotel.id, null, db, 500);
      const receipt = await deleteGym(hotel.id, db);
      return () => undoDeleteGym(receipt, db);
    },
    full: (d) => d.gyms,
    on: 'creating',
    saved: async () => {
      expect(await active()).toEqual([hotel.id]);
      expect(await db.gyms.count()).toBe(2);
    },
  },
  {
    what: 'Switch gyms in a workout',
    ready: async () => {
      const w = await working();
      before = w.before;
      return w.go;
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect(await active()).toEqual([hotel.id]);
      expect((await db.sessions.get(before.id))!.gymId).toBe(hotel.id);
      expect((await db.sets.toArray()).map((s) => s.gymId)).toEqual([full.id]);
    },
  },
  {
    what: 'Undo of a gym switch',
    ready: async () => {
      const w = await working();
      before = w.before;
      const receipt = await w.go();
      return () => undoGymSwitch(receipt, db);
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect(await active()).toEqual([full.id]);
      expect(await db.sessions.toArray()).toEqual([before]);
      expect((await db.sets.toArray())[0]!.gymId).toBeUndefined();
    },
  },
]);

describe('a refusal is not a full phone: at once, nothing freed', () => {
  it('a workout changed since the preview, a set logged since the switch, the only gym', async () => {
    const { before: s, go } = await working();
    await expect(switchGym(hotel.id, 'old', db)).rejects.toBeInstanceOf(SwitchStaleError);
    const receipt = await go();
    await logSet({ id: 'b', sessionId: s.id, exerciseId: s.exerciseIds![0]!, reps: 9, load: bar }, db);
    await expect(undoGymSwitch(receipt, db)).rejects.toBeInstanceOf(SwitchUndoStaleError);
    await db.sessions.clear();
    await db.sets.clear();
    await deleteGym(hotel.id, db);
    await expect(deleteGym(full.id, db)).rejects.toBeInstanceOf(LastGymError);
    expect(freedPictures()).toEqual([]);
  });
});
