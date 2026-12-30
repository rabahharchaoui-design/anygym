// A gym's weights per unit (SPEC 3: lb or kg is per gym). Every weight a gym stores is in its unit, so a
// switch puts the ones it has aside (Gym.otherUnit) and brings back the ones kept for the new unit. Pure.
import { defaultBars, defaultPlateInventory, defaultStackStep, equipmentPreset, hasPresetRack } from './gyms';
import type { DumbbellRange, Gym, Unit } from './types';
import { sameJson } from '../lib/sameJson';

/** Everything a gym stores in its unit, and when its equipment was confirmed in that unit. */
type GymUnitAnswers = NonNullable<Gym['otherUnit']>;

/** `rack`, unless it is only the app's own guess (the preset, never confirmed): that is not an answer to keep. */
const answered = (gym: Pick<Gym, 'type'>, a: Pick<GymUnitAnswers, 'unit' | 'dumbbellRange' | 'equipmentCheckedAt'>): DumbbellRange | undefined =>
  !a.dumbbellRange || (a.equipmentCheckedAt === undefined && hasPresetRack({ type: gym.type, unit: a.unit, dumbbellRange: a.dumbbellRange })) ? undefined : a.dumbbellRange;

/** A rack in this unit that is the person's answer (typed or confirmed), set or put aside; never the app's own guess. */
export const ownRack = (gym: Gym): boolean => !!(answered(gym, gym) ?? gym.rackAside);

/** Confirmed only in the other unit, whose date stood here while Dumbbells was off (checkedAt): not an answer given in this one. */
const lent = (gym: Gym): boolean => !gym.dumbbellRange && !gym.rackAside && gym.equipmentCheckedAt === gym.otherUnit?.equipmentCheckedAt;

/**
 * Dumbbells off or on. Off: the gym has none, in both units, so no rack is used; the rack given in this unit
 * is put aside (Gym.rackAside) and the other unit's stays where it is. On: the rack put aside is back; in a unit never answered there is none, so the gym is asked about.
 */
export function withDumbbells(gym: Gym, on: boolean): Gym {
  const { rackAside, ...rest } = gym;
  if (on) {
    const next: Gym = { ...rest, dumbbellRange: gym.dumbbellRange ?? rackAside ?? null };
    if (!gym.equipment.includes('dumbbells') && lent(gym)) delete next.equipmentCheckedAt;
    return next;
  }
  const aside = answered(gym, gym) ?? rackAside;
  return { ...rest, dumbbellRange: null, ...(aside ? { rackAside: aside } : {}) };
}

/** What the gym holds in its unit now, to keep for when that unit comes back. */
function answersOf(gym: Gym): GymUnitAnswers {
  const { unit, bars, stackStep, plateInventory, equipmentWeights, rackDoubt } = gym;
  const equipmentCheckedAt = lent(gym) ? undefined : gym.equipmentCheckedAt;
  return { unit, dumbbellRange: gym.dumbbellRange ?? gym.rackAside ?? null, bars, stackStep, plateInventory, equipmentWeights, ...(equipmentCheckedAt !== undefined ? { equipmentCheckedAt } : {}), ...(rackDoubt !== undefined ? { rackDoubt } : {}) };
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
 * When the equipment counts as confirmed in the new unit. With dumbbells on: exactly as the person left it there;
 * never confirmed in it, the gym check asks (Today's row, the check on a switch), as for a gym nobody was asked
 * about. With dumbbells off nothing is left to ask per unit ("none" is the answer): the latest in either stands.
 */
function checkedAt(gym: Gym, kept: GymUnitAnswers): number | undefined {
  if (gym.equipment.includes('dumbbells')) return kept.equipmentCheckedAt;
  const times = [gym.equipmentCheckedAt, kept.equipmentCheckedAt].filter((t) => t !== undefined);
  return times.length ? Math.max(...times) : undefined;
}

/** The gym in the other unit: exactly what was kept for it, or nothing answered yet. The rest of the gym stays. */
export function gymInUnit(gym: Gym, unit: Unit): Gym {
  if (gym.unit === unit) return gym;
  const kept = gym.otherUnit?.unit === unit ? gym.otherUnit : unansweredIn(gym, unit);
  const { equipmentCheckedAt: _was, rackAside: _aside, rackDoubt: _doubt, ...rest } = gym;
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
    ...(kept.rackDoubt !== undefined ? { rackDoubt: kept.rackDoubt } : {}),
    otherUnit: answersOf(gym),
  };
}

/**
 * Undo of a switch: `previous` (the gym from before it) again, except what was answered since (another
 * open copy): that stays, in the unit it was given in. Both gyms go back the same way, `previous` through
 * the switch first, so whatever differs then was changed since and is the gym's own.
 */
export function gymSwitchUndone(gym: Gym, previous: Gym): Gym {
  const switched = gymInUnit(previous, gym.unit);
  // The doubt the switch itself noted on the rack it left (setGymUnit) is part of the switch, not an answer.
  if (switched.otherUnit && gym.otherUnit?.rackDoubt !== undefined) switched.otherUnit.rackDoubt = gym.otherUnit.rackDoubt;
  const untouched = gymInUnit(switched, previous.unit);
  const now = gymInUnit(gym, previous.unit);
  const changed = (key: string) => !sameJson(now[key as keyof Gym], untouched[key as keyof Gym]);
  const back = Object.fromEntries([
    ...Object.entries(previous).filter(([key]) => !changed(key)),
    ...Object.entries(now).filter(([key]) => changed(key)),
  ]) as Gym;
  // With answers kept for the other unit the workouts no longer raise that doubt (mayBeOldSwitch), so it stays noted, as after switching back by hand.
  if (back.otherUnit && now.rackDoubt !== undefined) back.rackDoubt = now.rackDoubt;
  return back;
}
