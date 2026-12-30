// Undo of a lb / kg switch takes back only the switch: what was answered since (another open copy of the
// app, or this one while the Undo is up) stays, each weight in the unit it was given in.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setEquipmentWeight, setGymUnit, setMachineHorns, setPlateColors, undoGymUnit } from '../equipment';
import { confirmGymEquipment } from '../gymCheck';
import { setGymDetails, setGymEquipment } from '../gymList';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import type { EquipmentId, Gym } from '../types';

let db: AnyGymDB;
let before: Gym;
let n = 0;

const ODD = { min: 3.125, max: 50, step: 3.125 };
const NEWER = { min: 5, max: 65, step: 5 };
const KG = { min: 2, max: 24, step: 2 };
const LEG_PRESS = { kind: 'starting_resistance' as const, value: 118 };

beforeEach(async () => {
  db = new AnyGymDB(`anygym-unit-undo-${n++}`);
  await db.open();
  before = { ...makeGym({ name: 'Test', type: 'full', unit: 'lb', isActive: true }, 1), dumbbellRange: ODD, stackStep: 10, equipmentCheckedAt: 100, equipmentWeights: { leg_press: LEG_PRESS } };
  await db.gyms.add(before);
  await setGymUnit(before.id, 'kg', db);
});
afterEach(async () => {
  await db.delete();
});

const undo = async () => {
  const back = await undoGymUnit(before, db);
  expect(await db.gyms.get(before.id)).toEqual(back);
  return back;
};
const without = (id: EquipmentId) => before.equipment.filter((e) => e !== id);

describe('Undo of a unit switch', () => {
  it('nothing changed since: exactly the gym from before', async () => {
    expect(await undo()).toEqual(before);
  });

  it('answers that are not weights stay as changed since; the rest is as before', async () => {
    await setGymEquipment(before.id, without('leg_press'), undefined, db);
    await setMachineHorns(before.id, 'hack_squat', 1, db);
    await setPlateColors(before.id, 'color', db);
    await setGymDetails(before.id, { name: 'Renamed' }, db);
    expect(await undo()).toEqual({ ...before, equipment: without('leg_press'), machineHorns: { hack_squat: 1 }, plateColors: 'color', name: 'Renamed' });
  });

  it('kg answers given since are kept for kg, never shown in lb', async () => {
    await setGymEquipment(before.id, before.equipment, KG, db, 'kg');
    await setEquipmentWeight(before.id, 'trap_bar', { kind: 'bar_weight', value: 25 }, db, 'kg');
    await confirmGymEquipment(before.id, 200, db);
    const { otherUnit, ...lb } = await undo();
    expect(lb).toEqual(before);
    expect(otherUnit).toMatchObject({ unit: 'kg', dumbbellRange: KG, bars: { trap: 25 }, equipmentCheckedAt: 200 });
    expect(await setGymUnit(before.id, 'kg', db)).toMatchObject({ dumbbellRange: KG, bars: { trap: 25 }, equipmentCheckedAt: 200 });
  });

  it('a lb rack typed since, with the unit switched back and forth, is the one that comes back', async () => {
    await setGymUnit(before.id, 'lb', db);
    await setGymEquipment(before.id, before.equipment, NEWER, db, 'lb');
    await setGymUnit(before.id, 'kg', db);
    expect(await undo()).toMatchObject({ unit: 'lb', dumbbellRange: NEWER, equipmentWeights: before.equipmentWeights });
  });

  it('dumbbells turned off since stay off; the lb rack is back when they are on again', async () => {
    await setGymEquipment(before.id, without('dumbbells'), undefined, db);
    expect(await undo()).toMatchObject({ unit: 'lb', dumbbellRange: null, rackAside: ODD });
    expect((await setGymEquipment(before.id, before.equipment, undefined, db)).dumbbellRange).toEqual(ODD);
  });

  it('dumbbells turned on since stay on, with the lb rack that was put aside', async () => {
    await setGymUnit(before.id, 'lb', db);
    before = await setGymEquipment(before.id, without('dumbbells'), undefined, db);
    await setGymUnit(before.id, 'kg', db);
    await setGymEquipment(before.id, [...before.equipment, 'dumbbells'], undefined, db);
    const back = await undo();
    expect(back.equipment).toContain('dumbbells');
    expect(back.dumbbellRange).toEqual(ODD);
    expect(back.rackAside).toBeUndefined();
  });
});
