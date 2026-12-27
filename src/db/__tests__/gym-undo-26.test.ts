// Issue #26 (two tabs): Undo of a deleted gym puts back that gym and its machine answers only. It never
// writes another gym's active flag from what was true before the delete, and one gym is active after
// every delete, Undo and add.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeGym } from '../gyms';
import { addGym, deleteGym, undoDeleteGym } from '../gymList';
import { switchGym } from '../gymSwitch';
import { AnyGymDB } from '../schema';
import type { Gym } from '../types';

let db: AnyGymDB;
let home: Gym;
let hotel: Gym;
let full: Gym;
beforeEach(async () => {
  db = new AnyGymDB(`gym-undo-26-${crypto.randomUUID()}`);
  await db.open();
  home = makeGym({ name: 'Home', type: 'home', unit: 'lb' }, 1);
  hotel = { ...makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb', isActive: true }, 2), lastUsedAt: 200 };
  full = makeGym({ name: 'Full', type: 'full', unit: 'lb' }, 3);
  await db.gyms.bulkAdd([home, hotel, full]);
  await db.exerciseSettings.add({ exerciseId: 'leg-press', gymId: home.id, loadType: 'stack' });
});
afterEach(async () => {
  await db.delete();
});
const activeIds = async () => (await db.gyms.toArray()).filter((g) => g.isActive).map((g) => g.id);

describe('Undo of a deleted gym after the gyms changed', () => {
  it('Home deleted, Hotel (active) deleted, Home undone: Full stays the one active gym', async () => {
    const r = await deleteGym(home.id, db);
    await deleteGym(hotel.id, db);
    expect(await activeIds()).toEqual([full.id]);
    await undoDeleteGym(r, db);
    expect(await activeIds()).toEqual([full.id]);
    expect(await db.gyms.get(home.id)).toEqual(home);
    expect(await db.exerciseSettings.toArray()).toEqual([{ exerciseId: 'leg-press', gymId: home.id, loadType: 'stack' }]);
    expect(await db.gyms.get(hotel.id)).toBeUndefined();
  });

  it('an inactive gym undone after a switch: the switch stands, lastUsedAt included', async () => {
    const r = await deleteGym(home.id, db);
    await switchGym(full.id, null, db, 900);
    const now = await db.gyms.bulkGet([hotel.id, full.id]);
    await undoDeleteGym(r, db);
    expect(await activeIds()).toEqual([full.id]);
    expect(await db.gyms.bulkGet([hotel.id, full.id])).toEqual(now);
  });

  it('the active gym undone after a gym added since was made active: that choice stands, one active', async () => {
    const r = await deleteGym(hotel.id, db);
    const added = await addGym({ preset: 'outdoors', name: 'Park', unit: 'lb' }, db, 10);
    expect(await activeIds()).toHaveLength(1);
    await switchGym(added.id, null, db, 900);
    await undoDeleteGym(r, db);
    expect(await activeIds()).toEqual([added.id]);
    expect(await db.gyms.get(hotel.id)).toEqual({ ...hotel, isActive: false });
  });

  it('control: the active gym undone with nothing changed since is exactly as before', async () => {
    const before = await db.gyms.toArray();
    const r = await deleteGym(hotel.id, db);
    expect(await activeIds()).toHaveLength(1);
    await undoDeleteGym(r, db);
    expect(await db.gyms.toArray()).toEqual(before);
  });

  it('both deletions undone, in either order: Hotel is the one active gym again', async () => {
    const before = await db.gyms.toArray();
    for (const homeFirst of [true, false]) {
      const a = await deleteGym(home.id, db);
      const b = await deleteGym(hotel.id, db);
      for (const r of homeFirst ? [a, b] : [b, a]) {
        await undoDeleteGym(r, db);
        expect(await activeIds()).toHaveLength(1);
      }
      expect(await db.gyms.toArray()).toEqual(before);
    }
  });
});
