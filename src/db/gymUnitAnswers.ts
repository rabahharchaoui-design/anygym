// A gym's weights per unit (SPEC 3: lb or kg is per gym). Every weight a gym stores is in its unit, so a
// switch puts the ones it has aside (Gym.otherUnit) and brings back the ones kept for the new unit. Pure.
import { defaultBars, defaultPlateInventory, defaultStackStep, equipmentPreset, hasPresetRack } from './gyms';
import type { DumbbellRange, Gym, Unit } from './types';

/** Everything a gym stores in its unit, and when its equipment was confirmed in that unit. */
type GymUnitAnswers = NonNullable<Gym['otherUnit']>;

/** `rack`, unless it is only the app's own guess (the preset, never confirmed): that is not an answer to keep. */
const answered = (gym: Pick<Gym, 'type'>, a: Pick<GymUnitAnswers, 'unit' | 'dumbbellRange' | 'equipmentCheckedAt'>): DumbbellRange | undefined =>
  !a.dumbbellRange || (a.equipmentCheckedAt === undefined && hasPresetRack({ type: gym.type, unit: a.unit, dumbbellRange: a.dumbbellRange })) ? undefined : a.dumbbellRange;

/** A rack in this unit that is the person's answer (typed or confirmed), set or put aside; never the app's own guess. */
export const ownRack = (gym: Gym): boolean => !!(answered(gym, gym) ?? gym.rackAside);

/**
 * Dumbbells off or on. Off: the gym has none, in both units, so no rack is used; the rack given in this unit
 * is put aside (Gym.rackAside) and the other unit's stays where it is. On: the rack put aside is back.
 */
export function withDumbbells(gym: Gym, on: boolean): Gym {
  const { rackAside, ...rest } = gym;
  if (on) return { ...rest, dumbbellRange: gym.dumbbellRange ?? rackAside ?? null };
  const aside = answered(gym, gym) ?? rackAside;
  return { ...rest, dumbbellRange: null, ...(aside ? { rackAside: aside } : {}) };
}

/** What the gym holds in its unit now, to keep for when that unit comes back. */
function answersOf(gym: Gym): GymUnitAnswers {
  const { unit, bars, stackStep, plateInventory, equipmentWeights, equipmentCheckedAt } = gym;
  return { unit, dumbbellRange: gym.dumbbellRange ?? gym.rackAside ?? null, bars, stackStep, plateInventory, equipmentWeights, ...(equipmentCheckedAt !== undefined ? { equipmentCheckedAt } : {}) };
}

/**
 * A unit nothing was ever said in: true standards only, as a new gym in that unit has. A rack typed or
 * confirmed in the unit being left makes no rack here: it is asked, never a preset or a converted guess.
 * Still on the app's own unconfirmed preset: that kind of gym's preset here too, just as unconfirmed.
 */
const unansweredIn = (gym: Gym, unit: Unit): GymUnitAnswers => ({
  unit,
  dumbbellRange: gym.equipmentCheckedAt === undefined && hasPresetRack(gym) ? equipmentPreset(gym.type, unit).dumbbellRange : null,
  bars: defaultBars(unit),
  stackStep: defaultStackStep(unit),
  plateInventory: defaultPlateInventory(unit),
  equipmentWeights: {},
});

/**
 * When the equipment counts as confirmed in the new unit. With dumbbells on it needs a rack confirmed in
 * that unit: else never confirmed, so the gym check asks (Today's row, the check on a switch), the same
 * as for a gym nobody was asked about. Otherwise the latest "Looks right" in either unit stands.
 */
function checkedAt(gym: Gym, kept: GymUnitAnswers): number | undefined {
  if (gym.equipment.includes('dumbbells') && (!kept.dumbbellRange || kept.equipmentCheckedAt === undefined)) return undefined;
  const times = [gym.equipmentCheckedAt, kept.equipmentCheckedAt].filter((t) => t !== undefined);
  return times.length ? Math.max(...times) : undefined;
}

/** The gym in the other unit: exactly what was kept for it, or nothing answered yet. The rest of the gym stays. */
export function gymInUnit(gym: Gym, unit: Unit): Gym {
  if (gym.unit === unit) return gym;
  const kept = gym.otherUnit?.unit === unit ? gym.otherUnit : unansweredIn(gym, unit);
  const { equipmentCheckedAt: _was, rackAside: _aside, ...rest } = gym;
  const checked = checkedAt(gym, kept);
  const on = gym.equipment.includes('dumbbells');
  const aside = on ? undefined : answered(gym, kept);
  return {
    ...rest,
    unit,
    dumbbellRange: on ? kept.dumbbellRange : null,
    ...(aside ? { rackAside: aside } : {}),
    bars: kept.bars,
    stackStep: kept.stackStep,
    plateInventory: kept.plateInventory,
    equipmentWeights: kept.equipmentWeights,
    ...(checked !== undefined ? { equipmentCheckedAt: checked } : {}),
    otherUnit: answersOf(gym),
  };
}
