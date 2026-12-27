// Gyms, plans built and seeded random intakes shared by the generator's tests (generator-3.5, -curation, -properties).
import { generate } from '../../data/generator';
import { SWAP_DATA } from '../../data/patterns';
import { CATALOG_NAMES } from '../../data/importMatch';
import { equipmentPreset } from '../../db/gyms';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import { type GeneratorInput, type RawItem, type RawPlan } from '../generator';
import { workoutIdOf, type Candidate } from '../swap';
import type { GymKit } from '../picker';
import { DAYS, EXPERIENCE, FOCUS, GOALS, MINUTES, STYLES, type ExperienceId, type FocusId, type GoalId } from '../intake/options';

export const FULL: GymKit = (() => {
  const p = equipmentPreset('full', 'lb');
  return { equipment: p.equipment, dumbbellRange: p.dumbbellRange };
})();
export const HOTEL: GymKit = (() => {
  const p = equipmentPreset('hotel', 'lb');
  return { equipment: p.equipment, dumbbellRange: p.dumbbellRange };
})();
export const NOTHING: GymKit = { equipment: [], dumbbellRange: null };

export const ok = (input: GeneratorInput): RawPlan => {
  const r = generate(input);
  if (!r.ok) throw new Error(r.reason);
  return r.plan;
};
export const itemsOf = (plan: RawPlan): RawItem[] => plan.days.flatMap((d) => d.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items)));
export const blocksOf = (plan: RawPlan) => plan.days.flatMap((d) => d.blocks);

/** Every candidate a workout id can be, across the ladders. */
export const CANDIDATE = new Map<string, Candidate>();
for (const l of Object.values(SWAP_DATA.patterns)) for (const c of l.candidates) CANDIDATE.set(workoutIdOf(c), c);
export const CATALOG = new Set(CATALOG_NAMES.map((c) => c.id));

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pickOne = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
export const some = <T,>(r: () => number, xs: readonly T[], p: number): T[] => xs.filter(() => r() < p);

export function randomInput(seed: number): GeneratorInput {
  const r = rng(seed);
  const ids = [...CANDIDATE.keys()];
  const goals = some(r, GOALS.map((g) => g.id), 0.2).slice(0, 2) as GoalId[];
  const equipment = some(r, EQUIPMENT_IDS, r()) as EquipmentId[];
  const input: GeneratorInput = {
    goals,
    experience: pickOne(r, EXPERIENCE.map((e) => e.id)) as ExperienceId,
    days: pickOne(r, DAYS),
    minutes: pickOne(r, MINUTES),
    focus: some(r, FOCUS.map((f) => f.id), 0.2) as FocusId[],
    easyOn: some(r, ['lower_back', 'knees', 'shoulders', 'wrists', 'neck', 'hips'], 0.15),
    love: some(r, ids, 0.03),
    never: some(r, ids, 0.05),
    style: pickOne(r, STYLES.map((s) => s.id)),
    gym: { equipment, dumbbellRange: equipment.includes('dumbbells') && r() < 0.8 ? { min: 5, max: 50, step: 5 } : null },
  };
  return input;
}
