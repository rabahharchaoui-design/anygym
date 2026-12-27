// A gym's weights per unit (SPEC 3: lb or kg is per gym). Every weight a gym stores is in its unit, so a
// switch puts the ones it has aside (Gym.otherUnit) and brings back the ones kept for the new unit. Pure.
import { defaultBars, defaultPlateInventory, defaultStackStep, equipmentPreset, hasPresetRack } from './gyms';
import type { Gym, Unit } from './types';

/** Everything a gym stores in its unit, and when its equipment was confirmed in that unit. */
type GymUnitAnswers = NonNullable<Gym['otherUnit']>;

/** What the gym holds in its unit now, to keep for when that unit comes back. */
function answersOf(gym: Gym): GymUnitAnswers {
  const { unit, dumbbellRange, bars, stackStep, plateInventory, equipmentWeights, equipmentCheckedAt } = gym;
  return { unit, dumbbellRange, bars, stackStep, plateInventory, equipmentWeights, ...(equipmentCheckedAt !== undefined ? { equipmentCheckedAt } : {}) };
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
  const { equipmentCheckedAt: _was, ...rest } = gym;
  const checked = checkedAt(gym, kept);
  return {
    ...rest,
    unit,
    dumbbellRange: gym.equipment.includes('dumbbells') ? kept.dumbbellRange : null,
    bars: kept.bars,
    stackStep: kept.stackStep,
    plateInventory: kept.plateInventory,
    equipmentWeights: kept.equipmentWeights,
    ...(checked !== undefined ? { equipmentCheckedAt: checked } : {}),
    otherUnit: answersOf(gym),
  };
}
