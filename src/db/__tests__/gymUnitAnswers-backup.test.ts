// A backup of a gym that keeps weights for its other unit (Gym.otherUnit): it passes the check, comes back
// whole on Replace and on Merge, and a damaged kept part is refused. Backups without it are as before.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { setGymUnit } from '../equipment';
import { setGymEquipment } from '../gymList';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import type { Gym } from '../types';
import { parseBackup, serializeBackup, type Backup } from '../../lib/backup';

const ODD = { min: 3.125, max: 50, step: 3.125 };
let from: AnyGymDB;
let to: AnyGymDB;
let gym: Gym;
let n = 0;

beforeEach(async () => {
  from = new AnyGymDB(`unit-answers-from-${n}`);
  to = new AnyGymDB(`unit-answers-to-${n++}`);
  await from.open();
  await to.open();
  gym = { ...makeGym({ name: 'Gym', type: 'full', unit: 'lb', isActive: true }, 1), dumbbellRange: ODD, equipmentCheckedAt: 5 };
  await from.gyms.add(gym);
});
afterEach(async () => {
  await from.delete();
  await to.delete();
});

const parsed = async (): Promise<Backup> => {
  const p = parseBackup(serializeBackup(await exportBackup(from)));
  if (!p.ok) throw new Error(p.error);
  return p.backup;
};

describe('backup of a gym that switched units', () => {
  it('Replace brings it back whole, and switching back still gives the rack', async () => {
    const kg = await setGymUnit(gym.id, 'kg', from);
    await restoreReplace(await parsed(), to);
    expect(await to.gyms.toArray()).toEqual([kg]);
    expect(await setGymUnit(gym.id, 'lb', to)).toMatchObject({ dumbbellRange: ODD, equipmentCheckedAt: 5 });
  });

  it('Merge adds it whole beside the gym of this phone', async () => {
    const kg = await setGymUnit(gym.id, 'kg', from);
    await to.gyms.add(makeGym({ name: 'Here', type: 'home', unit: 'kg', isActive: true }, 2));
    await restoreMerge(await parsed(), to);
    expect(await to.gyms.get(gym.id)).toEqual({ ...kg, isActive: false });
  });

  it('a rack put aside while Dumbbells is off comes back too, and a broken one is refused', async () => {
    const off = await setGymEquipment(gym.id, gym.equipment.filter((e) => e !== 'dumbbells'), undefined, from);
    await restoreReplace(await parsed(), to);
    expect(await to.gyms.toArray()).toEqual([off]);
    expect(off.rackAside).toEqual(ODD);
    await from.gyms.put({ ...off, rackAside: { ...ODD, step: 0 } });
    expect(parseBackup(serializeBackup(await exportBackup(from))).ok).toBe(false);
  });

  it('a doubt noted about a kept rack comes back too, and a broken one is refused', async () => {
    const now = await setGymUnit(gym.id, 'kg', from);
    const noted = { ...now, otherUnit: { ...now.otherUnit!, rackDoubt: 100 } };
    await from.gyms.put(noted);
    await restoreReplace(await parsed(), to);
    expect(await to.gyms.toArray()).toEqual([noted]);
    await from.gyms.put({ ...noted, rackDoubt: 'x' as never });
    expect(parseBackup(serializeBackup(await exportBackup(from))).ok).toBe(false);
  });

  it('a gym that never switched (an old backup) restores as it was', async () => {
    await restoreReplace(await parsed(), to);
    expect(await to.gyms.toArray()).toEqual([gym]);
  });

  it.each([
    ['a rack that is no rack', { dumbbellRange: { min: 5, max: 50, step: 0 } }],
    ['a plate that does not exist', { plateInventory: [{ weight: 999, enabled: true }] }],
    ['a stack step of 0', { stackStep: 0 }],
  ])('refuses %s in the kept part', async (_what, broken) => {
    const kg = await setGymUnit(gym.id, 'kg', from);
    await from.gyms.put({ ...kg, otherUnit: { ...kg.otherUnit!, ...broken } });
    expect(parseBackup(serializeBackup(await exportBackup(from))).ok).toBe(false);
  });
});
