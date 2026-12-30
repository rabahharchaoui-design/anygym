// Per gym, per machine weight answers (SPEC 5.3 first use prompt). Every write is transactional.
import { saveFreeingRoom } from '../lib/storageFull';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { BarId, EquipmentWeight, Gym, PlateColors, Unit } from './types';
import { sharedKey } from './gyms';
import { oldSwitchFound } from './gymCheck';
import { gymInUnit, gymSwitchUndone } from './gymUnitAnswers';
import { preserveLegacyBars } from './history';
import { writeFreeingRoom } from './writeFreeingRoom';

/** Machines whose answer is also a bar weight in `gym.bars`, kept in sync in the same write. */
const BAR_OF: Record<string, BarId> = { smith_machine: 'smith', ez_curl_bar: 'ez_curl', trap_bar: 'trap' };

function valid(entry: EquipmentWeight): boolean {
  return entry.value === null || (Number.isFinite(entry.value) && entry.value >= 0);
}

/** The gym's unit changed since the answer was typed (another tab, PLAN 2.0c): nothing was saved. */
export class UnitChangedError extends Error {
  constructor() {
    super('The gym units changed');
  }
}

/**
 * Saves the answer for one machine at one gym and returns the updated gym.
 * Smith, EZ curl and trap bar answers also set the matching `bars` weight (plates only = 0).
 * `unit`: the unit the answer was typed in (PLAN 2.0c). When the gym is in another unit by now
 * (changed in another tab), nothing is saved (UnitChangedError): 35 lb is never stored as 35 kg.
 * A bar answer first stores the bar of older sets logged here without one (preserveLegacyBars),
 * in the same transaction, so they never move between histories.
 */
export async function setEquipmentWeight(
  gymId: string,
  machineId: string,
  entry: EquipmentWeight,
  db: AnyGymDB = defaultDb,
  unit?: Unit,
): Promise<Gym> {
  if (!machineId || !valid(entry)) throw new Error('Invalid equipment weight');
  return saveFreeingRoom(() => db.transaction('rw', [db.gyms, db.sets, db.sessions, db.tombstones], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    if (unit !== undefined && unit !== gym.unit) throw new UnitChangedError();
    const next: Gym = { ...gym, equipmentWeights: { ...gym.equipmentWeights, [machineId]: { ...entry } } };
    // A gym's first cable answer is also its shared default (W4cable): the other cable stations start
    // from it instead of asking again. Once there, it is never changed by one station's answer.
    const shared = sharedKey(machineId);
    if (shared && !gym.equipmentWeights[shared]) next.equipmentWeights[shared] = { ...entry };
    const bar = BAR_OF[machineId];
    if (bar) {
      if (gym.bars[bar] !== entry.value) await preserveLegacyBars(db, gym);
      next.bars = { ...gym.bars, [bar]: entry.value };
    }
    await db.gyms.put(next);
    return next;
  }));
}

/**
 * The answer to "Does this machine load on one side or both?" for one plate machine at one gym
 * (PLAN 3.6h2), returned with the updated gym. Only this machine's answer changes; every saved set
 * keeps its own snapshot (Load.horns), so nothing logged before is ever rewritten.
 */
export async function setMachineHorns(gymId: string, machineId: string, horns: 1 | 2, db: AnyGymDB = defaultDb): Promise<Gym> {
  if (!machineId || (horns !== 1 && horns !== 2)) throw new Error('Invalid machine sides');
  return saveFreeingRoom(() => db.transaction('rw', db.gyms, async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...gym, machineHorns: { ...gym.machineHorns, [machineId]: horns } };
    await db.gyms.put(next);
    return next;
  }));
}

/** Colored (IWF) plates or plain black plates in the plate drawings, per gym (Settings). */
export async function setPlateColors(gymId: string, mode: PlateColors, db: AnyGymDB = defaultDb): Promise<Gym> {
  if (mode !== 'black' && mode !== 'color') throw new Error('Invalid plate colors');
  return writeFreeingRoom(db, [db.gyms], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...gym, plateColors: mode };
    await db.gyms.put(next);
    return next;
  });
}

/**
 * lb or kg for a gym (SPEC 3: the unit is per gym). Every weight the gym stores is in its unit, so
 * switching keeps its plates, bars, stack step, dumbbells and machine answers for that unit and brings
 * back the ones given in the new unit before (gymUnitAnswers.ts). A unit never answered starts from its
 * standards with no rack: never a converted guess, never a preset rack. The plate color choice stays.
 * The same unit again changes nothing.
 * Before the gym changes, older sets logged here without a bar id get the bar their stored
 * evidence resolves to on the gym as it is (PLAN 2.0c, preserveLegacyBars), in the same
 * transaction: a legacy Smith set never turns into Olympic history after the switch.
 */
export async function setGymUnit(gymId: string, unit: Unit, db: AnyGymDB = defaultDb): Promise<Gym> {
  if (unit !== 'lb' && unit !== 'kg') throw new Error('Invalid unit');
  return writeFreeingRoom(db, [db.gyms, db.sets, db.sessions, db.tombstones], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    if (gym.unit === unit) return gym;
    await preserveLegacyBars(db, gym);
    const next = gymInUnit(gym, unit);
    // The rack it leaves may be one the old switch put there, not asked about yet: noted beside its confirmation, so it is asked once it is back.
    if (next.otherUnit && (await oldSwitchFound({ ...gym, dumbbellRange: gym.dumbbellRange ?? gym.rackAside ?? null }, db))) next.otherUnit.rackDoubt = gym.equipmentCheckedAt!;
    await db.gyms.put(next);
    return next;
  });
}

/**
 * Undo of a unit switch (3.6z A14, SPEC 13.1 undo instead of confirm): puts the gym back as it
 * was before the switch, plates, bars, stack step, dumbbells and answers included. What was changed
 * since (another open copy) stays (gymSwitchUndone). Only while the gym is still in the other unit. The bar ids the
 * switch wrote onto older sets stay: they name the same bars on the gym as it was.
 */
export async function undoGymUnit(previous: Gym, db: AnyGymDB = defaultDb): Promise<Gym> {
  return writeFreeingRoom(db, [db.gyms], async () => {
    const gym = await db.gyms.get(previous.id);
    if (!gym) throw new Error('Gym not found');
    if (gym.unit === previous.unit) return gym;
    const back = gymSwitchUndone(gym, previous);
    await db.gyms.put(back);
    return back;
  });
}
