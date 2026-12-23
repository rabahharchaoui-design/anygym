// A dumbbell range typed by hand: what is wrong with it, and the range it makes.
import type { DumbbellRange, Unit } from '../../db/types';
import { dumbbellCapIn, MAX_DUMBBELL_STEP, MIN_DUMBBELL_STEP, validDumbbellRange } from './dumbbells';
import { add } from './exact';
import { MAX_EXACT_HELD } from './held';
import { convertForGym } from './units';

export type DumbbellRangeProblems = {
  min?: 'number' | 'zero' | 'decimals';
  max?: 'number' | 'zero' | 'under-min' | 'too-heavy' | 'decimals';
  step?: 'number' | 'too-small' | 'misses-max' | 'decimals';
};

/**
 * TF1 C: a typed rack number has at most 2 decimals, the precision formatAmount shows exactly, so
 * every dumbbell on the rack (lightest + n × step) is shown as the weight it is (a 0.625 lb step
 * would list a 3.125 lb dumbbell shown as "3.1 lb"). Real racks (0.5, 1, 2, 2.5 kg; 1.25, 2.5, 5 lb)
 * all fit.
 */
const tooPrecise = (n: number | null): boolean => n !== null && !Number.isNaN(n) && Math.abs(n * 100 - Math.round(n * 100)) >= 1e-6;

const typedNumber = (t: string): number | null => {
  const v = t.trim().replace(',', '.');
  if (v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * What is wrong with a dumbbell range typed by hand (PLAN 3.3, SPEC 3), per field, so "abc" in one
 * never blames another. Empty fields are simply not filled in yet. A comma counts as a point. A
 * step that can never land on the heaviest is a problem: those dumbbells would not exist.
 * PLAN G1b: the heaviest alone is enough (one dumbbell of that weight). Zero, or a heaviest that
 * converts past the limit, is still named on the heaviest.
 * PLAN 3.5j: `maxUnit`, the unit the heaviest was typed in ("22 kg" at a lb gym). In the other unit
 * the heaviest is a cap, not a dumbbell: it becomes the rack's heaviest at or under it
 * (dumbbellCapIn), so it can never miss the steps; under the lightest is the only problem left.
 */
export function dumbbellRangeProblems(min: string, max: string, step: string, unit: Unit, maxUnit: Unit = unit): DumbbellRangeProblems {
  const lo = typedNumber(min);
  const hi = typedNumber(max);
  const by = typedNumber(step);
  const out: DumbbellRangeProblems = {};
  if (Number.isNaN(lo)) out.min = 'number';
  else if (lo !== null && lo <= 0) out.min = 'zero';
  else if (tooPrecise(lo)) out.min = 'decimals';
  if (Number.isNaN(by)) out.step = 'number';
  else if (by !== null && (by < MIN_DUMBBELL_STEP || by > MAX_DUMBBELL_STEP)) out.step = 'too-small';
  else if (tooPrecise(by)) out.step = 'decimals';
  if (Number.isNaN(hi)) out.max = 'number';
  else if (hi !== null && hi > MAX_EXACT_HELD[maxUnit]) out.max = 'too-heavy';
  else if (maxUnit === unit && tooPrecise(hi)) out.max = 'decimals';
  else if (hi !== null && lo === null && by === null && heaviestAlone(hi, unit, maxUnit) === null) out.max = hi <= 0 ? 'zero' : 'too-heavy';
  else if (maxUnit !== unit) {
    if (hi !== null && lo !== null && by !== null && !out.min && !out.step && dumbbellCapIn(hi, maxUnit, unit, lo, by) === null) out.max = 'under-min';
    return out;
  } else if (hi !== null && lo !== null && !Number.isNaN(lo) && !out.min && hi < lo) out.max = 'under-min';
  if (!out.step && by !== null && lo !== null && hi !== null && !out.min && !out.max) {
    const steps = add(hi, -lo) / by;
    if (Math.abs(steps - Math.round(steps)) > 1e-6) out.step = 'misses-max';
  }
  return out;
}

/**
 * The heaviest typed by itself, in the gym's unit. null when it is not a dumbbell weight: not
 * above 0, or past the limit once it is in the gym's unit.
 */
function heaviestAlone(hi: number, unit: Unit, maxUnit: Unit): number | null {
  if (!(hi > 0)) return null;
  const top = maxUnit === unit ? hi : convertForGym(hi, maxUnit, unit);
  if (!Number.isFinite(top) || top <= 0 || top > MAX_EXACT_HELD[unit]) return null;
  return top;
}

/**
 * The range, once it is a real rack: all three fields, or the heaviest alone (PLAN G1b, one dumbbell
 * of that weight). Else null. `maxUnit`: see dumbbellRangeProblems.
 */
export function parseDumbbellRange(min: string, max: string, step: string, unit: Unit, maxUnit: Unit = unit): DumbbellRange | null {
  const problems = dumbbellRangeProblems(min, max, step, unit, maxUnit);
  if (problems.min || problems.max || problems.step) return null;
  const lo = typedNumber(min);
  const hi = typedNumber(max);
  const by = typedNumber(step);
  // Lightest and step left empty: the rack is the heaviest they typed, and nothing lighter is invented.
  if (hi !== null && lo === null && by === null) {
    const top = heaviestAlone(hi, unit, maxUnit);
    if (top === null) return null;
    const alone: DumbbellRange = { min: top, max: top, step: MIN_DUMBBELL_STEP, heaviestOnly: true };
    return validDumbbellRange(alone) ? alone : null;
  }
  if (lo === null || hi === null || by === null) return null;
  const top = maxUnit === unit ? hi : dumbbellCapIn(hi, maxUnit, unit, lo, by);
  if (top === null) return null;
  const typed: DumbbellRange = { min: lo, max: top, step: by };
  return validDumbbellRange(typed) ? typed : null;
}
