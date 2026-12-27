// What a gym is (SPEC 3, 5.3): its units, equipment, rack, bars, plates and answers. Every weight is in its unit.

export type Unit = 'lb' | 'kg';
export type GymType = 'full' | 'hotel' | 'home' | 'none';

/**
 * SPEC 3 equipment picker items, in picker order: the 29 the app shipped with before Point & Lift.
 * Never reordered or renamed (saved gyms and backups keep these strings). "Everything" and the full
 * gym plan fit are judged on this list, so a gym saved before the machines below arrived reads the same.
 */
export const CORE_EQUIPMENT_IDS = [
  'barbell_rack',
  'flat_bench',
  'adjustable_bench',
  'dumbbells',
  'kettlebells',
  'cable_station',
  'smith_machine',
  'leg_press',
  'leg_extension',
  'leg_curl',
  'chest_press_machine',
  'pec_deck',
  'lat_pulldown',
  'seated_row',
  'shoulder_press_machine',
  'calf_raise_machine',
  'hip_adductor_abductor',
  'hyperextension_bench',
  'pull_up_bar',
  'dip_station',
  'resistance_bands',
  'ez_curl_bar',
  'treadmill',
  'bike',
  'stair_climber',
  'rower',
  'jump_rope',
  // PLAN 3.5j (G's Guam hotel gym): added last so every saved list keeps its order.
  'elliptical',
  'yoga_mat',
] as const;

/**
 * Point & Lift machines (docs/point-and-lift.md, PL-a): machines the app had no id for, appended at the
 * END so every saved list keeps its order (the PLAN 3.5j rule). Only machines with a real exercise in
 * data/catalog.json get one; append only, never reorder.
 */
export const MACHINE_EQUIPMENT_IDS = ['hack_squat', 'ab_crunch_machine', 'preacher_curl_bench', 't_bar_row', 'rear_delt_fly_machine', 'standing_calf_raise', 'chest_supported_row'] as const;

/** Every equipment id, in picker order: the core list, then the Point & Lift machines. */
export const EQUIPMENT_IDS = [...CORE_EQUIPMENT_IDS, ...MACHINE_EQUIPMENT_IDS] as const;
export type EquipmentId = (typeof EQUIPMENT_IDS)[number];

/**
 * Dumbbell range in the gym's unit. `heaviestOnly` (PLAN G1b): the heaviest was typed and the
 * lightest and the step were left empty, so the rack is that one dumbbell. The stored step only
 * keeps the range valid; the fields show those two empty.
 */
export type DumbbellRange = { min: number; max: number; step: number; heaviestOnly?: true };

/** Bar weights in the gym's unit. `null` = unknown until the user answers the first use prompt. */
export type Bars = {
  olympic: number | null;
  womens: number | null;
  ez_curl: number | null;
  trap: number | null;
  /** 0 means "count plates only". */
  smith: number | null;
};
export type BarId = keyof Bars;

/**
 * Per machine weight answers, keyed by machine id (e.g. 'leg_press').
 * A missing key or `value: null` means unknown; never guess.
 */
export type EquipmentWeight = {
  /** 'bar_weight': Smith, EZ curl or trap bar weight (mirrored into `bars`). */
  kind: 'plates_only' | 'starting_resistance' | 'stack_step' | 'bar_weight';
  value: number | null;
};

export type PlateToggle = { weight: number; enabled: boolean };
export type Collars = 'none' | 'competition';
export type PlateColors = 'black' | 'color';

export type Gym = {
  id: string;
  name: string;
  type: GymType;
  unit: Unit;
  equipment: EquipmentId[];
  /** null when the gym has no dumbbells. */
  dumbbellRange: DumbbellRange | null;
  bars: Bars;
  /** Default stack step for stack machines and cables (SPEC 5.3: 5 lb / 2.5 kg). Per machine 'stack_step' entries override it. */
  stackStep: number;
  equipmentWeights: Record<string, EquipmentWeight>;
  plateInventory: PlateToggle[];
  collars: Collars;
  plateColors: PlateColors;
  isActive: boolean;
  createdAt: number;
  /** PLAN 3.9 (additive, not indexed): the town, typed by the user ("Tokyo"). Missing: none given. */
  city?: string;
  /** PLAN 3.9 (additive, not indexed): when this gym was last made the active one, for "recent gyms". */
  lastUsedAt?: number;
  /** PLAN 3.6 (additive, not indexed): the last "How much time today?" pick at this gym (SPEC 7.4). */
  timeBudgetMin?: number;
  /**
   * PLAN 3.6h2 (additive, not indexed): per plate machine (machine id), the person's answer to
   * "Does this machine load on one side or both?": 1 or 2. Missing machine: not answered (the
   * machine's data, else both sides, as before). Not a weight, so a unit change keeps it.
   */
  machineHorns?: Record<string, 1 | 2>;
  /** PLAN G1 (additive, not indexed): when the person last said "Looks right" to this gym's equipment
   * (or made it with + New gym, which asks). Missing: never confirmed, so switching to it asks first. */
  equipmentCheckedAt?: number;
  /**
   * TF1 decision 13 (additive, not indexed): where this gym is, as the person said it (the intake's
   * place question, or the + New gym card). Missing: not said (older gyms, No equipment), so a type
   * 'none' gym is never assumed to be outdoors. Read only through lib/intake/gymPlace.ts.
   */
  place?: GymPlace;
  /** Additive, not indexed: the weights kept for the gym's other unit (db/gymUnitAnswers.ts). Missing: never switched. */
  otherUnit?: Pick<Gym, 'unit' | 'dumbbellRange' | 'bars' | 'stackStep' | 'plateInventory' | 'equipmentWeights' | 'equipmentCheckedAt' | 'rackDoubt'>;
  /**
   * Additive, not indexed: the confirmation (its equipmentCheckedAt) whose rack the old unit switch may have put
   * there, noted when the unit is switched (lib/oldUnitSwitch.ts). Gone with "Looks right" or a rack typed.
   */
  rackDoubt?: number;
  /**
   * Additive, not indexed: the rack in this unit while Dumbbells is off (dumbbellRange is null then); it is
   * the gym's rack again when they are turned on. The other unit's stays in otherUnit. Never the app's own guess.
   */
  rackAside?: DumbbellRange;
};

/** The intake's place answers (lib/intake/options.ts PLACES), as a gym records them. */
export type GymPlace = 'full' | 'hotel' | 'home' | 'outdoors' | 'mix';
