import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { ensureFirstGym } from '../bootstrap';
import { addGym, setGymEquipment } from '../gymList';
import { confirmGymEquipment } from '../gymCheck';
import { equipmentAnswered, saveIntake } from '../intake';
import { makeGym } from '../gyms';
import { exportBackup, restoreReplace } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { showsCheckRow } from '../../lib/gymCheckRow';
import { GYM_PRESETS } from '../../lib/gymPresets';
import type { IntakeAnswers } from '../../lib/intake/funnel';
import type { Gym } from '../types';

// PLAN G1b (docs/gym-check-g1.md): which gyms were made without asking (Today's row asks them once)
// and which were asked (never the row). Every origin of a gym, including an existing user's after updating.
let n = 0;
const names: string[] = [];
const fresh = async () => {
  const name = `anygym-g1b-${n++}`;
  names.push(name);
  const db = new AnyGymDB(name);
  await db.open();
  return db;
};
afterEach(async () => {
  while (names.length) await Dexie.delete(names.pop()!);
});

const TODAY = '2026-12-12';
const row = (gym: Gym | undefined) => showsCheckRow(gym, { inWorkout: false, later: null, today: TODAY });
const active = async (db: AnyGymDB) => (await db.gyms.toArray()).find((g) => g.isActive)!;
const answers = (extra: Partial<IntakeAnswers> = {}): IntakeAnswers => ({ goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' }, place: 'hotel', equipment: ['dumbbells', 'treadmill'], ...extra });

describe('who is asked from Today', () => {
  it('first start "My Gym" is made without asking: unconfirmed, the row shows', async () => {
    const db = await fresh();
    const gym = await ensureFirstGym(db);
    expect(gym.name).toBe('My Gym');
    expect(gym.equipmentCheckedAt).toBeUndefined();
    expect(row(gym)).toBe(true);
  });

  it('an intake that answered the equipment step confirms the gym (no row); the dumbbells answered stay as answered', async () => {
    const db = await fresh();
    await ensureFirstGym(db);
    await saveIntake(answers({ dumbbellRange: { min: 5, max: 50, step: 5 } }), db, 1_000);
    const gym = await active(db);
    expect(gym.equipmentCheckedAt).toBe(1_000);
    expect(gym.equipment).toEqual(['dumbbells', 'treadmill']);
    expect(row(gym)).toBe(false);
  });

  it('an intake that skipped the equipment (the place preset used) leaves it unconfirmed: the row shows', async () => {
    const db = await fresh();
    await ensureFirstGym(db);
    const skipped = answers({ skipped: ['equipment'] });
    delete skipped.equipment;
    expect(equipmentAnswered(skipped)).toBe(false);
    await saveIntake(skipped, db, 1_000);
    const gym = await active(db);
    expect(gym.type).toBe('hotel');
    expect(gym.equipmentCheckedAt).toBeUndefined();
    expect(row(gym)).toBe(true);
  });

  it('an intake without a place never touches the gym: "My Gym" stays unconfirmed', async () => {
    const db = await fresh();
    const before = await ensureFirstGym(db);
    const noPlace = answers();
    delete noPlace.place;
    await saveIntake(noPlace, db, 1_000);
    expect(await active(db)).toEqual(before);
  });

  it('a redo that replaces a confirmed gym\'s equipment with the place preset (skipped) unconfirms it; a redo with no gym change keeps it', async () => {
    const db = await fresh();
    await ensureFirstGym(db);
    await saveIntake(answers(), db, 1_000);
    expect((await active(db)).equipmentCheckedAt).toBe(1_000);
    // Same answers again: the gym is not rewritten at all.
    await saveIntake(answers(), db, 2_000, { start: answers() });
    expect((await active(db)).equipmentCheckedAt).toBe(1_000);
    const skipped = answers({ place: 'full', skipped: ['equipment'] });
    delete skipped.equipment;
    await saveIntake(skipped, db, 3_000, { start: answers() });
    expect((await active(db)).equipmentCheckedAt).toBeUndefined();
  });

  it('a gym with workouts is never rewritten by the intake (its confirmation untouched either way)', async () => {
    const db = await fresh();
    const gym = await ensureFirstGym(db);
    await db.sessions.add({ id: 's1', gymId: gym.id, startedAt: 1, endedAt: 2, exerciseIds: [] } as never);
    await saveIntake(answers(), db, 1_000);
    expect(await active(db)).toEqual(gym);
  });

  it('+ New gym was asked: saving it confirms (no row, and no check on its first switch)', async () => {
    const db = await fresh();
    await ensureFirstGym(db);
    for (const p of GYM_PRESETS) {
      const g = await addGym({ preset: p.id, name: p.label, unit: 'lb', equipment: [], dumbbellRange: null }, db, 5_000);
      expect(g.equipmentCheckedAt, p.id).toBe(5_000);
      expect(row({ ...g, isActive: true }), p.id).toBe(false);
    }
  });

  it('an existing user after updating: a gym from before G1 (no field) is asked once, workouts or not; one confirmed through G1 never', async () => {
    const db = await fresh();
    const old = makeGym({ name: 'Gold\'s', type: 'full', unit: 'lb', isActive: true }, 1);
    const confirmed = makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb' }, 2);
    await db.gyms.bulkAdd([old, confirmed]);
    await db.sessions.add({ id: 's1', gymId: old.id, startedAt: 1, endedAt: 2, exerciseIds: [] } as never);
    await confirmGymEquipment(confirmed.id, 3, db);
    expect(row(await db.gyms.get(old.id))).toBe(true);
    expect(row({ ...(await db.gyms.get(confirmed.id))!, isActive: true })).toBe(false);
    // Nothing about the update rewrites a gym: the old record is exactly as saved.
    expect(await db.gyms.get(old.id)).toEqual(old);
  });

  it('an edit alone never confirms (G1): Settings edits keep the row', async () => {
    const db = await fresh();
    const gym = await ensureFirstGym(db);
    const edited = await setGymEquipment(gym.id, ['treadmill'], undefined, db);
    expect(edited.equipmentCheckedAt).toBeUndefined();
    expect(row(edited)).toBe(true);
  });

  it('a restored backup keeps each gym\'s answer: confirmed stays confirmed, unconfirmed stays asked', async () => {
    const db = await fresh();
    const a = makeGym({ name: 'A', type: 'full', unit: 'lb', isActive: true }, 1);
    const b = makeGym({ name: 'B', type: 'hotel', unit: 'lb' }, 2);
    b.equipmentCheckedAt = 9;
    await db.gyms.bulkAdd([a, b]);
    const parsed = parseBackup(serializeBackup(await exportBackup(db, 50)));
    if (!parsed.ok) throw new Error('backup did not parse');
    const other = await fresh();
    await restoreReplace(parsed.backup, other);
    expect((await other.gyms.get(a.id))!.equipmentCheckedAt).toBeUndefined();
    expect((await other.gyms.get(b.id))!.equipmentCheckedAt).toBe(9);
  });
});

describe('+ New gym never saves a rack it was not given', () => {
  it('dumbbells on and no rack typed: no rack (never the kind\'s typical one), for every kind', async () => {
    const db = await fresh();
    for (const p of GYM_PRESETS) {
      const g = await addGym({ preset: p.id, name: p.label, unit: 'kg', equipment: ['dumbbells'] }, db);
      expect(g.dumbbellRange, p.id).toBeNull();
    }
  });

  it('No dumbbells (dumbbells off) saves no rack even when one was typed before', async () => {
    const db = await fresh();
    const g = await addGym({ preset: 'hotel', name: 'Tiny', unit: 'lb', equipment: ['treadmill'], dumbbellRange: { min: 5, max: 50, step: 5 } }, db);
    expect(g.equipment).toEqual(['treadmill']);
    expect(g.dumbbellRange).toBeNull();
  });

  it('a typed rack is saved exactly', async () => {
    const db = await fresh();
    const g = await addGym({ preset: 'hotel', name: 'Typed', unit: 'lb', equipment: ['dumbbells'], dumbbellRange: { min: 10, max: 40, step: 5 } }, db);
    expect(g.dumbbellRange).toEqual({ min: 10, max: 40, step: 5 });
  });
});
