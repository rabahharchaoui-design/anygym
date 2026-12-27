// lb / kg on a gym keeps what was given in each unit (bug hunt Dec 27): switching back brings back exactly
// that rack and those answers, a unit never answered has no rack and is not confirmed.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setEquipmentWeight, setGymUnit, undoGymUnit } from '../equipment';
import { confirmGymEquipment } from '../gymCheck';
import { setGymEquipment } from '../gymList';
import { equipmentPreset, makeGym } from '../gyms';
import { saveIntake } from '../intake';
import { AnyGymDB } from '../schema';
import type { Gym, Session, WorkoutSet } from '../types';
import { dumbbellsInRange } from '../../lib/load';
import { asksOldSwitch } from '../../lib/oldUnitSwitch';

let db: AnyGymDB;
let gym: Gym;
let n = 0;

const ODD = { min: 3.125, max: 50, step: 3.125 };
const KG = { min: 2, max: 24, step: 2 };

beforeEach(async () => {
  db = new AnyGymDB(`anygym-unit-answers-${n++}`);
  await db.open();
  gym = {
    ...makeGym({ name: 'Test', type: 'full', unit: 'lb', isActive: true }, 1),
    dumbbellRange: ODD,
    stackStep: 10,
    equipmentCheckedAt: 100,
  };
  gym.plateInventory = gym.plateInventory.map((p) => (p.weight === 35 ? { ...p, enabled: false } : p));
  await db.gyms.add(gym);
  await setEquipmentWeight(gym.id, 'trap_bar', { kind: 'bar_weight', value: 55 }, db);
  await setEquipmentWeight(gym.id, 'leg_press', { kind: 'starting_resistance', value: 118 }, db);
  gym = (await db.gyms.get(gym.id))!;
});
afterEach(async () => {
  await db.delete();
});

const stored = async () => (await db.gyms.get(gym.id))!;
const withoutKept = ({ otherUnit: _kept, ...rest }: Gym) => rest;

describe('switching units', () => {
  it('and back: the rack, plates, bars, stack step, machine answers and the confirmation are exactly as they were', async () => {
    const kg = await setGymUnit(gym.id, 'kg', db);
    expect(kg.dumbbellRange).toBeNull();
    expect(kg.equipmentCheckedAt).toBeUndefined();
    const back = await setGymUnit(gym.id, 'lb', db);
    expect(withoutKept(back)).toEqual(withoutKept(gym));
    expect(dumbbellsInRange(back.dumbbellRange!)).toEqual(dumbbellsInRange(ODD));
    expect(await stored()).toEqual(back);
  });

  it('each unit keeps its own, however often it is switched', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment, KG, db, 'kg');
    await setEquipmentWeight(gym.id, 'leg_press', { kind: 'starting_resistance', value: 50 }, db, 'kg');
    await confirmGymEquipment(gym.id, 200, db);
    const kg = await stored();
    for (let i = 0; i < 2; i++) {
      expect(await setGymUnit(gym.id, 'lb', db)).toMatchObject({ dumbbellRange: ODD, equipmentWeights: gym.equipmentWeights });
      expect(withoutKept(await setGymUnit(gym.id, 'kg', db))).toEqual(withoutKept(kg));
    }
  });

  it.each(['full', 'hotel', 'home'] as const)('a new %s gym still on its preset, never confirmed, is just what a new one in kg is', async (type) => {
    const fresh = makeGym({ name: 'New', type, unit: 'lb' }, 2);
    await db.gyms.add(fresh);
    const kg = await setGymUnit(fresh.id, 'kg', db);
    expect(withoutKept(kg)).toEqual({ ...makeGym({ name: 'New', type, unit: 'kg' }, 2), id: fresh.id });
    expect(withoutKept(await setGymUnit(fresh.id, 'lb', db))).toEqual(fresh);
  });

  it.each([
    ['confirmed, though it is the preset', { dumbbellRange: { min: 5, max: 100, step: 5 }, equipmentCheckedAt: 9 }],
    ['typed, though never confirmed', { dumbbellRange: { min: 5, max: 90, step: 5 } }],
    ['typed as one dumbbell', { dumbbellRange: { min: 100, max: 100, step: 0.25, heaviestOnly: true as const } }],
    ['cleared', { dumbbellRange: null }],
  ])('a rack %s: the new unit starts empty and asks', async (_what, own) => {
    const g: Gym = { ...makeGym({ name: 'Mine', type: 'full', unit: 'lb' }, 2), ...own };
    await db.gyms.add(g);
    const kg = await setGymUnit(g.id, 'kg', db);
    expect(kg.dumbbellRange).toBeNull();
    expect(kg.equipmentCheckedAt).toBeUndefined();
  });

  it('a rack only the app guessed comes back as it was: never confirmed', async () => {
    const guessed = makeGym({ name: 'New', type: 'hotel', unit: 'lb' }, 2);
    await db.gyms.add(guessed);
    await setGymUnit(guessed.id, 'kg', db);
    await setGymEquipment(guessed.id, guessed.equipment, KG, db, 'kg');
    await confirmGymEquipment(guessed.id, 300, db);
    const back = await setGymUnit(guessed.id, 'lb', db);
    expect(back.dumbbellRange).toEqual(guessed.dumbbellRange);
    expect(back.equipmentCheckedAt).toBeUndefined();
  });

  it('dumbbells turned off meanwhile stay off, and the gym stays confirmed', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment.filter((e) => e !== 'dumbbells'), undefined, db);
    await confirmGymEquipment(gym.id, 200, db);
    expect(await setGymUnit(gym.id, 'lb', db)).toMatchObject({ dumbbellRange: null, equipmentCheckedAt: 200 });
  });

  it('Undo puts back the whole record, what was kept for the other unit included', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment, KG, db, 'kg');
    const before = await setGymUnit(gym.id, 'lb', db);
    await setGymUnit(gym.id, 'kg', db);
    expect(await undoGymUnit(before, db)).toEqual(before);
    expect(await stored()).toEqual(before);
  });

  it('what was logged there is not touched', async () => {
    await db.sessions.add({ id: 's', gymId: gym.id, startedAt: 1, endedAt: 2, imported: false, exerciseIds: ['x'] } as never);
    await db.sets.add({ id: 'a', sessionId: 's', exerciseId: 'x', order: 0, kind: 'work', uncertain: false, reps: 8, load: { kind: 'dumbbell_each', unit: 'lb', total: 6.25 } } as never);
    const before = [await db.sessions.toArray(), await db.sets.toArray()];
    await setGymUnit(gym.id, 'kg', db);
    await setGymUnit(gym.id, 'lb', db);
    expect([await db.sessions.toArray(), await db.sets.toArray()]).toEqual(before);
  });
});

describe('a confirmation given in a unit', () => {
  it('comes back exactly, also with the rack cleared by hand, and with a later one in the other unit', async () => {
    await setGymEquipment(gym.id, gym.equipment, null, db);
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment, KG, db, 'kg');
    await confirmGymEquipment(gym.id, 200, db);
    expect((await setGymUnit(gym.id, 'lb', db)).equipmentCheckedAt).toBe(100);
    expect((await setGymUnit(gym.id, 'kg', db)).equipmentCheckedAt).toBe(200);
  });

  it('off is an answer (no question in a unit never answered); on again there, it is asked', async () => {
    const list = gym.equipment;
    await setGymEquipment(gym.id, list.filter((e) => e !== 'dumbbells'), undefined, db);
    expect((await setGymUnit(gym.id, 'kg', db)).equipmentCheckedAt).toBe(100);
    const on = await setGymEquipment(gym.id, list, undefined, db);
    expect(on.dumbbellRange).toBeNull();
    expect(on.equipmentCheckedAt).toBeUndefined();
    expect(await setGymUnit(gym.id, 'lb', db)).toMatchObject({ dumbbellRange: ODD, equipmentCheckedAt: 100 });
  });

  it('is not lent for good to a unit never answered: off there is no question, on again it is asked after the next switch', async () => {
    const list = gym.equipment;
    await setGymEquipment(gym.id, list.filter((e) => e !== 'dumbbells'), undefined, db);
    expect((await setGymUnit(gym.id, 'kg', db)).equipmentCheckedAt).toBe(100);
    await setGymUnit(gym.id, 'lb', db);
    await setGymEquipment(gym.id, list, undefined, db);
    expect((await setGymUnit(gym.id, 'kg', db)).equipmentCheckedAt).toBeUndefined();
  });
});

describe('Dumbbells turned off', () => {
  const off = (g: Gym) => setGymEquipment(g.id, g.equipment.filter((e) => e !== 'dumbbells'), undefined, db);
  const on = (g: Gym) => setGymEquipment(g.id, [...g.equipment, 'dumbbells'], undefined, db);
  const bothRacks = async () => {
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment, KG, db, 'kg');
    await confirmGymEquipment(gym.id, 200, db);
    return setGymUnit(gym.id, 'lb', db);
  };

  it('in one unit, then a switch: none in either while off, both racks back when on again', async () => {
    await off(await bothRacks());
    expect((await stored()).dumbbellRange).toBeNull();
    const kg = await setGymUnit(gym.id, 'kg', db);
    expect(kg.dumbbellRange).toBeNull();
    expect((await on(kg)).dumbbellRange).toEqual(KG);
    const lb = await setGymUnit(gym.id, 'lb', db);
    expect(lb.dumbbellRange).toEqual(ODD);
    expect(lb.rackAside).toBeUndefined();
  });

  it('however often the unit is switched while off', async () => {
    await off(await bothRacks());
    for (const u of ['kg', 'lb', 'kg', 'lb'] as const) expect((await setGymUnit(gym.id, u, db)).dumbbellRange).toBeNull();
    expect((await on(await stored())).dumbbellRange).toEqual(ODD);
    expect((await setGymUnit(gym.id, 'kg', db)).dumbbellRange).toEqual(KG);
  });

  it('in a unit never answered: on again there is asked, the first rack is still kept', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await off(await stored());
    expect((await on(await stored())).dumbbellRange).toBeNull();
    expect((await setGymUnit(gym.id, 'lb', db)).dumbbellRange).toEqual(ODD);
  });

  it('a rack cleared by hand does not come back, nor one only the app guessed', async () => {
    await setGymEquipment(gym.id, gym.equipment, null, db);
    await off(await stored());
    expect((await on(await stored())).dumbbellRange).toBeNull();
    const fresh = makeGym({ name: 'New', type: 'full', unit: 'lb' }, 2);
    await db.gyms.add(fresh);
    expect((await off(fresh)).rackAside).toBeUndefined();
  });
});

describe('a rack the old switch put there, units switched again before it was asked about', () => {
  /** Confirmed in lb at 100, switched by the old code (the kg preset, still confirmed), trained in `unit` since. */
  const hit = async (unit: 'lb' | 'kg') => {
    const { type } = gym;
    const old = { ...makeGym({ name: 'Old', type, unit: 'kg' }, 1), equipmentCheckedAt: 100 };
    await db.gyms.add(old);
    await db.sessions.add({ id: `s-${old.id}`, gymId: old.id, startedAt: 150, endedAt: 160, imported: false } as Session);
    await db.sets.add({ id: `x-${old.id}`, sessionId: `s-${old.id}`, exerciseId: 'dumbbell-bench-press', order: 0, kind: 'work', uncertain: false, load: { kind: 'dumbbell_each', unit, total: 40 } } as WorkoutSet);
    return old;
  };

  it('is still asked about when its unit is back; the unit switched to is asked, not given a preset', async () => {
    const old = await hit('lb');
    const lb = await setGymUnit(old.id, 'lb', db);
    expect(lb).toMatchObject({ dumbbellRange: null });
    expect(lb.equipmentCheckedAt).toBeUndefined();
    const kg = await setGymUnit(old.id, 'kg', db);
    expect(kg.dumbbellRange).toEqual(old.dumbbellRange);
    // The confirmation given for kg comes back with it; the question about it is kept beside it.
    expect(kg.equipmentCheckedAt).toBe(100);
    expect(kg.rackDoubt).toBe(100);
    expect(asksOldSwitch(kg)).toBe(100);
    // "Looks right" answers it for good, however often the unit is switched after.
    await confirmGymEquipment(old.id, 300, db);
    await setGymUnit(old.id, 'lb', db);
    const again = await setGymUnit(old.id, 'kg', db);
    expect(again.equipmentCheckedAt).toBe(300);
    expect(asksOldSwitch(again)).toBeUndefined();
  });

  it('a rack typed since answers it too', async () => {
    const old = await hit('lb');
    await setGymUnit(old.id, 'lb', db);
    await setGymUnit(old.id, 'kg', db);
    expect((await setGymEquipment(old.id, old.equipment, KG, db, 'kg')).rackDoubt).toBeUndefined();
  });

  it('also with Dumbbells turned off in between', async () => {
    const old = await hit('lb');
    await setGymEquipment(old.id, old.equipment.filter((e) => e !== 'dumbbells'), undefined, db);
    await setGymUnit(old.id, 'lb', db);
    await setGymEquipment(old.id, old.equipment, undefined, db);
    expect(asksOldSwitch(await setGymUnit(old.id, 'kg', db))).toBe(100);
  });

  it('Undo of the switch is still the exact gym', async () => {
    const old = await hit('lb');
    await setGymUnit(old.id, 'lb', db);
    expect(await undoGymUnit(old, db)).toEqual(old);
  });

  it('a preset confirmed with nothing to say it was switched stays confirmed', async () => {
    const old = await hit('kg');
    await setGymUnit(old.id, 'lb', db);
    expect((await setGymUnit(old.id, 'kg', db)).equipmentCheckedAt).toBe(100);
  });
});

describe('the intake', () => {
  const units = (weight: 'lb' | 'kg') => ({ weight, distance: 'km' as const, measure: 'cm' as const, body: 'male' as const });

  it('a first intake in kg with no place said starts like a new kg gym: its preset, never confirmed', async () => {
    const fresh = makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 3);
    await db.gyms.clear();
    await db.gyms.add(fresh);
    await saveIntake({ units: units('kg') }, db);
    const g = (await db.gyms.get(fresh.id))!;
    expect(g).toMatchObject({ unit: 'kg', dumbbellRange: { min: 2, max: 50, step: 2 } });
    expect(g.equipmentCheckedAt).toBeUndefined();
  });

  it('a redo that changes the unit at the same place has no rack until it is asked; the first one is kept', async () => {
    const start = { units: units('lb'), place: 'full' as const, equipment: gym.equipment, dumbbellRange: ODD };
    const { dumbbellRange: _rack, ...rest } = start;
    await saveIntake({ ...rest, units: units('kg') }, db, 5, { start });
    expect(await stored()).toMatchObject({ unit: 'kg', dumbbellRange: null });
    expect((await stored()).equipmentCheckedAt).toBeUndefined();
    expect((await setGymUnit(gym.id, 'lb', db)).dumbbellRange).toEqual(ODD);
  });

  it('a redo at a place never confirmed gets the preset of the new unit, as a new gym does', async () => {
    const fresh = makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 3);
    await db.gyms.clear();
    await db.gyms.add(fresh);
    const start = { units: units('lb'), place: 'full' as const, dumbbellRange: fresh.dumbbellRange!, skipped: ['equipment' as const] };
    const { dumbbellRange: _rack, ...rest } = start;
    await saveIntake({ ...rest, units: units('kg') }, db, 5, { start });
    const g = (await db.gyms.get(fresh.id))!;
    expect(g).toMatchObject({ unit: 'kg', dumbbellRange: { min: 2, max: 50, step: 2 } });
    expect(g.equipmentCheckedAt).toBeUndefined();
  });

  it('a redo with no earlier answers is not another place: the racks given in both units stay', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await setGymEquipment(gym.id, gym.equipment, KG, db, 'kg');
    await confirmGymEquipment(gym.id, 200, db);
    const was = await stored();
    await saveIntake({ units: units('kg'), place: 'full' }, db, 5);
    const g = await stored();
    expect(g.otherUnit).toEqual(was.otherUnit);
    expect(g.dumbbellRange).toEqual(KG);
    expect((await setGymUnit(gym.id, 'lb', db)).dumbbellRange).toEqual(ODD);
  });

  it('nor when only the gym says its place, and it is the same one', async () => {
    await db.gyms.put({ ...gym, place: 'full' });
    await setGymUnit(gym.id, 'kg', db);
    await saveIntake({ units: units('kg'), place: 'full' }, db, 5);
    expect((await stored()).otherUnit?.dumbbellRange).toEqual(ODD);
  });

  it('the gym says another place: its old racks go, with no earlier answers too', async () => {
    await db.gyms.put({ ...gym, place: 'full' });
    await setGymUnit(gym.id, 'kg', db);
    await saveIntake({ units: units('kg'), place: 'hotel' }, db, 5);
    expect((await stored()).otherUnit).toBeUndefined();
  });

  it('a first intake at a gym still on the app\'s own preset gets the preset of the place said', async () => {
    const fresh = makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 3);
    await db.gyms.clear();
    await db.gyms.add(fresh);
    await saveIntake({ units: units('lb'), place: 'hotel' }, db);
    expect((await db.gyms.get(fresh.id))!.dumbbellRange).toEqual(equipmentPreset('hotel', 'lb').dumbbellRange);
  });

  it('another place drops the weights kept for the old one', async () => {
    await setGymUnit(gym.id, 'kg', db);
    await saveIntake({ units: units('kg'), place: 'hotel' }, db, 5, { start: { units: units('kg'), place: 'full' } });
    expect((await stored()).otherUnit).toBeUndefined();
  });
});
