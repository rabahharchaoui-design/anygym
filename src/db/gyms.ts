// Gym profile defaults (SPEC 3 presets, SPEC 5.3 bars and plate inventory).
import { newId } from './ids';
import {
  CORE_EQUIPMENT_IDS,
  type Bars,
  type DumbbellRange,
  type EquipmentWeight,
  type EquipmentId,
  type Gym,
  type GymType,
  type PlateColors,
  type PlateToggle,
  type Unit,
} from './types';

/** Only true standards get numbers. Everything brand dependent stays null until the user answers. */
export function defaultBars(unit: Unit): Bars {
  return {
    olympic: unit === 'lb' ? 45 : 20,
    womens: unit === 'lb' ? 35 : 15,
    ez_curl: null,
    trap: null,
    smith: null,
  };
}

const PLATES_ON: Record<Unit, number[]> = {
  lb: [45, 35, 25, 10, 5, 2.5],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
const PLATES_OFF: Record<Unit, number[]> = {
  lb: [100, 55, 1.25],
  kg: [2, 1.5, 1, 0.5],
};

/** Every plate the gym could have, heaviest first, with SPEC 5.3 on/off defaults. */
export function defaultPlateInventory(unit: Unit): PlateToggle[] {
  return [
    ...PLATES_ON[unit].map((weight) => ({ weight, enabled: true })),
    ...PLATES_OFF[unit].map((weight) => ({ weight, enabled: false })),
  ].sort((a, b) => b.weight - a.weight);
}

/** SPEC 5.3 default stack step; the first use prompt confirms or edits it. */
export function defaultStackStep(unit: Unit): number {
  return unit === 'lb' ? 5 : 2.5;
}

/**
 * Weights audit MAJOR 4: each cable exercise is its own station, keyed `cable_station:<exerciseId>`.
 * Before, every cable shared one `cable_station` answer; that answer is never deleted and still
 * loads for a station not answered on its own (no data loss on upgrade).
 */
export const CABLE_STATION = 'cable_station';
export const cableStationId = (exerciseId: string): string => `${CABLE_STATION}:${exerciseId}`;
/** The gym's shared cable answer a cable station falls back to (and seeds, db/equipment.ts), else undefined. */
export const sharedKey = (machineId: string): string | undefined => (machineId.startsWith(`${CABLE_STATION}:`) ? CABLE_STATION : undefined);

/** This machine's own answer, else (a cable station) the answer once shared by every cable. */
function answerFor<T>(answers: Partial<Record<string, T>> | undefined, machineId: string): T | undefined {
  const shared = sharedKey(machineId);
  return answers?.[machineId] ?? (shared ? answers?.[shared] : undefined);
}

/** Stack step for a machine: its own 'stack_step' answer if set, else the gym default. */
export function stackStepFor(gym: Pick<Gym, 'stackStep' | 'equipmentWeights'>, machineId: string): number {
  const own = answerFor(gym.equipmentWeights, machineId);
  return own?.kind === 'stack_step' && own.value !== null ? own.value : gym.stackStep;
}

/** The saved answer for a machine at this gym, or undefined when never answered. */
export function equipmentWeightFor(gym: Pick<Gym, 'equipmentWeights'>, machineId: string): EquipmentWeight | undefined {
  return answerFor(gym.equipmentWeights, machineId);
}

/**
 * How many sides of a plate machine carry the plates at this gym (PLAN 3.6h2): the person's answer,
 * else what the machine's data says for sure (`sure`: a leg press sled loads both), else null (not
 * known: the math counts both sides, as before, and the weight sheet asks once).
 */
export function machineHornsFor(gym: Pick<Gym, 'machineHorns'>, machineId: string, sure?: 1 | 2): 1 | 2 | null {
  return answerFor(gym.machineHorns, machineId) ?? sure ?? null;
}

/**
 * Starting resistance of a plate loaded machine: 0 for "plates only", the listed value, or
 * null until the user answers (then the UI shows "+ start", never a guess).
 */
export function machineStartFor(gym: Pick<Gym, 'equipmentWeights'>, machineId: string): number | null {
  const own = answerFor(gym.equipmentWeights, machineId);
  if (own?.kind === 'plates_only') return 0;
  if (own?.kind === 'starting_resistance') return own.value;
  return null;
}

export function defaultPlateColors(_unit: Unit): PlateColors {
  // PLAN M17 (Monolith's one accent rule): plates are drawn flat in white and greys; the competition
  // colours are the user's choice in Settings ("Colored plates"). A gym saved before keeps its setting.
  return 'black';
}

/** Full gym dumbbell range. A starting point the user edits, like every preset. */
const FULL_DUMBBELLS: Record<Unit, DumbbellRange> = {
  lb: { min: 5, max: 100, step: 5 },
  kg: { min: 2, max: 50, step: 2 },
};
const HOTEL_DUMBBELLS: Record<Unit, DumbbellRange> = {
  lb: { min: 5, max: 50, step: 5 },
  kg: { min: 2, max: 24, step: 2 },
};

export type EquipmentPreset = { equipment: EquipmentId[]; dumbbellRange: DumbbellRange | null };

export function equipmentPreset(type: GymType, unit: Unit): EquipmentPreset {
  switch (type) {
    case 'full':
      // The core list: a new full gym is the same as before Point & Lift and never claims a machine
      // nobody confirmed (hack squat, T bar row...); those are added by tapping or scanning.
      return { equipment: [...CORE_EQUIPMENT_IDS], dumbbellRange: { ...FULL_DUMBBELLS[unit] } };
    case 'hotel':
      return {
        equipment: ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike'],
        dumbbellRange: { ...HOTEL_DUMBBELLS[unit] },
      };
    // Home: dumbbells, bands and pull up bar start off; the user picks.
    case 'home':
    case 'none':
      return { equipment: [], dumbbellRange: null };
  }
}

/** The rack is the one the app starts this kind of gym with in its unit (a starting point, unless the person confirmed it). */
export function hasPresetRack(gym: Pick<Gym, 'type' | 'unit' | 'dumbbellRange'>): boolean {
  const preset = equipmentPreset(gym.type, gym.unit).dumbbellRange;
  const own = gym.dumbbellRange;
  return !!preset && !!own && !own.heaviestOnly && own.min === preset.min && own.max === preset.max && own.step === preset.step;
}

export type NewGymInput = { name: string; type: GymType; unit: Unit; isActive?: boolean; city?: string };

/** Builds a complete gym record with defaults. Pure; does not write. */
export function makeGym({ name, type, unit, isActive = false, city }: NewGymInput, now = Date.now()): Gym {
  const preset = equipmentPreset(type, unit);
  const gym: Gym = {
    id: newId(),
    name,
    type,
    unit,
    equipment: preset.equipment,
    dumbbellRange: preset.dumbbellRange,
    bars: defaultBars(unit),
    stackStep: defaultStackStep(unit),
    equipmentWeights: {},
    plateInventory: defaultPlateInventory(unit),
    collars: 'none',
    plateColors: defaultPlateColors(unit),
    isActive,
    createdAt: now,
  };
  if (city) gym.city = city;
  return gym;
}
