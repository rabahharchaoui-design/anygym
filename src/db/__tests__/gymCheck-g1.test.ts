import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB, SCHEMA_V1 } from '../schema';
import { makeGym } from '../gyms';
import { addGym, setGymEquipment } from '../gymList';
import { confirmGymEquipment, lastWorkoutAt } from '../gymCheck';
import { exportBackup, restoreReplace } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { needsGymCheck } from '../../lib/gymCheck';
import type { Session } from '../types';

// PLAN G1 (docs/gym-check-g1.md): Gym.equipmentCheckedAt, additive and not indexed (no version bump).
let n = 0;
const names: string[] = [];
const fresh = async () => {
  const name = `anygym-gymcheck-${n++}`;
  names.push(name);
  const db = new AnyGymDB(name);
  await db.open();
  return db;
};
afterEach(async () => {
  while (names.length) await Dexie.delete(names.pop()!);
});

describe('the confirmed field', () => {
  it('a gym saved before G1 (old shape, no field) opens unchanged and counts as unconfirmed', async () => {
    const name = `anygym-gymcheck-old-${n++}`;
    names.push(name);
    const v1 = new Dexie(name);
    v1.version(1).stores(SCHEMA_V1);
    await v1.open();
    const old = makeGym({ name: 'Old gym', type: 'full', unit: 'lb', isActive: false }, 1000);
    await v1.table('gyms').add(old);
    v1.close();
    const db = new AnyGymDB(name);
    await db.open();
    const after = await db.gyms.get(old.id);
    expect(after).toEqual(old);
    expect(after!.equipmentCheckedAt).toBeUndefined();
    expect(needsGymCheck(after!, 'other', 5000)).toBe(true);
    db.close();
  });

  it('+ New gym marks the gym confirmed when it is made', async () => {
    const db = await fresh();
    const gym = await addGym({ preset: 'hotel', name: 'Harbor Hotel', unit: 'lb', equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } }, db, 1_700_000_000_000);
    expect((await db.gyms.get(gym.id))!.equipmentCheckedAt).toBe(1_700_000_000_000);
  });

  it('Looks right stamps only equipmentCheckedAt; an equipment edit never confirms', async () => {
    const db = await fresh();
    const gym = makeGym({ name: 'Club', type: 'full', unit: 'kg', isActive: false }, 1000);
    await db.gyms.add(gym);
    await setGymEquipment(gym.id, ['dumbbells'], undefined, db);
    const edited = (await db.gyms.get(gym.id))!;
    expect(edited.equipmentCheckedAt).toBeUndefined();
    await confirmGymEquipment(gym.id, 9000, db);
    expect(await db.gyms.get(gym.id)).toEqual({ ...edited, equipmentCheckedAt: 9000 });
    await expect(confirmGymEquipment('missing', 1, db)).rejects.toThrow();
  });

  it('backup and restore keep the confirmation, and an older file without it restores unconfirmed', async () => {
    const db = await fresh();
    const a = { ...makeGym({ name: 'A', type: 'full', unit: 'lb', isActive: true }, 1000), equipmentCheckedAt: 4242 };
    const b = makeGym({ name: 'B', type: 'hotel', unit: 'lb', isActive: false }, 2000);
    await db.gyms.bulkAdd([a, b]);
    const parsed = parseBackup(serializeBackup(await exportBackup(db, 50)));
    if (!parsed.ok) throw new Error('backup did not parse');
    await db.gyms.clear();
    await restoreReplace(parsed.backup, db);
    expect((await db.gyms.get(a.id))!.equipmentCheckedAt).toBe(4242);
    expect((await db.gyms.get(b.id))!.equipmentCheckedAt).toBeUndefined();
  });

  it('a backup with a wrong confirmation value is refused', async () => {
    const db = await fresh();
    await db.gyms.add({ ...makeGym({ name: 'A', type: 'full', unit: 'lb', isActive: true }, 1000), equipmentCheckedAt: 1 });
    const text = serializeBackup(await exportBackup(db, 50)).replace('"equipmentCheckedAt":1', '"equipmentCheckedAt":"yes"');
    expect(parseBackup(text).ok).toBe(false);
  });
});

describe('lastWorkoutAt', () => {
  it('the newest finished workout at the gym (G1c: one in progress has not finished), never an imported one, undefined when none', async () => {
    const db = await fresh();
    const s = (id: string, gymId: string, startedAt: number, extra: Partial<Session> = {}): Session => ({ id, gymId, startedAt, imported: false, ...extra });
    await db.sessions.bulkAdd([
      s('a', 'g1', 100, { endedAt: 200 }),
      s('b', 'g1', 500),
      s('c', 'g1', 9_999_999, { imported: true, importSeq: 9_999_999 }),
      s('d', 'g2', 800, { endedAt: 900 }),
    ]);
    expect(await lastWorkoutAt('g1', db)).toBe(200);
    expect(await lastWorkoutAt('g2', db)).toBe(900);
    expect(await lastWorkoutAt('g3', db)).toBeUndefined();
  });
});

// Weights audit 5 (taken by PLAN G1): a rack typed in one unit is never saved into a gym now in the other.
describe('setGymEquipment with the unit the rack was typed in', () => {
  it('saves the rack when the unit still matches and drops it when the gym changed unit', async () => {
    const db = await fresh();
    const gym = makeGym({ name: 'Club', type: 'full', unit: 'kg', isActive: false }, 1000);
    await db.gyms.add(gym);
    await setGymEquipment(gym.id, ['dumbbells'], { min: 5, max: 50, step: 5 }, db, 'lb');
    expect((await db.gyms.get(gym.id))!.dumbbellRange).toBeNull();
    await setGymEquipment(gym.id, ['dumbbells'], { min: 2, max: 24, step: 2 }, db, 'kg');
    expect((await db.gyms.get(gym.id))!.dumbbellRange).toEqual({ min: 2, max: 24, step: 2 });
    // No unit given: as before (the caller vouches for it).
    await setGymEquipment(gym.id, ['dumbbells'], { min: 4, max: 40, step: 4 }, db);
    expect((await db.gyms.get(gym.id))!.dumbbellRange).toEqual({ min: 4, max: 40, step: 4 });
  });
});
