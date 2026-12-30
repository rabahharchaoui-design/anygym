// A full phone: the answer about a bar or a machine frees the cached pictures once and is saved on the
// second try; still full, or another error, it fails as before with the gym as it was.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureFirstGym } from '../bootstrap';
import { UnitChangedError, setEquipmentWeight, setMachineHorns } from '../equipment';
import { AnyGymDB } from '../schema';
import type { Gym } from '../types';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { failWrites } from './failWrites';

let n = 0;
let db: AnyGymDB;
let gym: Gym;
let freed: string[] = [];
beforeEach(async () => {
  db = new AnyGymDB(`anygym-equipment-quota-${n++}`);
  await db.open();
  gym = await ensureFirstGym(db);
  freed = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (freed.push(name), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

const answers = [
  ['the bar weight', () => setEquipmentWeight(gym.id, 'smith_machine', { kind: 'bar_weight', value: 20 }, db, gym.unit), () => ({ bars: { smith: 20 } })],
  ['the machine sides', () => setMachineHorns(gym.id, 'leg-press', 2, db), () => ({ machineHorns: { 'leg-press': 2 } })],
] as const;

describe.each(answers)('%s on a full phone', (_what, save, saved) => {
  it('storage full once: pictures go, the answer is saved', async () => {
    const tries = failWrites(db.gyms, 'updating', 1);
    const next = await save();
    expect(tries()).toBe(2);
    expect(freed).toEqual([...PICTURE_CACHES]);
    expect(next).toMatchObject(saved());
    expect(await db.gyms.toArray()).toEqual([next]);
  });

  it('still full: the same error, the gym as it was', async () => {
    const tries = failWrites(db.gyms, 'updating');
    await expect(save()).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(tries()).toBe(2);
    expect(await db.gyms.toArray()).toEqual([gym]);
  });

  it('another error: tried once, nothing freed', async () => {
    const tries = failWrites(db.gyms, 'updating', 1, () => new Error('disk'));
    await expect(save()).rejects.toThrow('disk');
    expect(tries()).toBe(1);
    expect(freed).toEqual([]);
  });
});

it('the gym changed units meanwhile: refused at once', async () => {
  const other = gym.unit === 'lb' ? 'kg' : 'lb';
  await expect(setEquipmentWeight(gym.id, 'smith_machine', { kind: 'bar_weight', value: 20 }, db, other)).rejects.toBeInstanceOf(UnitChangedError);
  expect(freed).toEqual([]);
});
