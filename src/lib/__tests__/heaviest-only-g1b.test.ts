import { describe, expect, it } from 'vitest';
import { sanitizeAnswers } from '../intake/sanitize';
import { canContinue } from '../intake/funnel';
import { equipmentSummary } from '../gymPresets';
import { MIN_DUMBBELL_STEP, convertForGym, dumbbellRangeProblems, dumbbellsInRange, parseDumbbellRange } from '../load';

// Issue 22 (PLAN G1b): the heaviest alone is a rack. Lightest and step stay empty, and no lighter
// dumbbell is invented. One of those two typed without the other is still not a rack.
const alone = (max: string, unit: 'lb' | 'kg' = 'lb', maxUnit: 'lb' | 'kg' = unit) => parseDumbbellRange('', max, '', unit, maxUnit);

describe('heaviest alone is a rack (issue 22)', () => {
  it('saves that one dumbbell and offers nothing lighter', () => {
    expect(alone('50')).toEqual({ min: 50, max: 50, step: MIN_DUMBBELL_STEP, heaviestOnly: true });
    expect(dumbbellsInRange(alone('50')!)).toEqual([50]);
    expect(dumbbellRangeProblems('', '50', '', 'lb')).toEqual({});
    expect(alone('  40 ')).toEqual({ min: 40, max: 40, step: MIN_DUMBBELL_STEP, heaviestOnly: true });
    expect(alone('50,5', 'kg')).toEqual({ min: 50.5, max: 50.5, step: MIN_DUMBBELL_STEP, heaviestOnly: true });
    expect(equipmentSummary({ equipment: ['dumbbells'], dumbbellRange: alone('50')!, unit: 'lb' })).toBe('Dumbbells 50 lb');
  });

  it('still needs both the lightest and the step once either one is typed', () => {
    expect(parseDumbbellRange('5', '50', '', 'lb')).toBeNull();
    expect(parseDumbbellRange('', '50', '5', 'lb')).toBeNull();
    expect(dumbbellRangeProblems('5', '50', '', 'lb')).toEqual({});
    expect(parseDumbbellRange('5', '50', '5', 'lb')).toEqual({ min: 5, max: 50, step: 5 });
    expect(parseDumbbellRange('', '', '', 'lb')).toBeNull();
  });

  it('refuses a heaviest that is not a dumbbell weight', () => {
    expect(alone('0')).toBeNull();
    expect(dumbbellRangeProblems('', '0', '', 'lb')).toEqual({ max: 'zero' });
    expect(alone('-5')).toBeNull();
    expect(alone('600')).toBeNull();
    expect(dumbbellRangeProblems('', '600', '', 'lb')).toEqual({ max: 'too-heavy' });
    expect(dumbbellRangeProblems('', '250', '', 'lb', 'kg')).toEqual({ max: 'too-heavy' });
    expect(parseDumbbellRange('', '250', '', 'lb', 'kg')).toBeNull();
  });

  it('a heaviest typed in the other unit is that one dumbbell in the gym unit', () => {
    const top = convertForGym(22, 'kg', 'lb');
    const range = alone('22', 'lb', 'kg')!;
    expect(range).toEqual({ min: top, max: top, step: MIN_DUMBBELL_STEP, heaviestOnly: true });
    expect(dumbbellsInRange(range)).toHaveLength(1);
    expect(dumbbellRangeProblems('', '22', '', 'lb', 'kg')).toEqual({});
  });

  it('lets intake continue, and a saved copy still comes back as heaviest only', () => {
    const range = alone('40')!;
    expect(canContinue('equipment', { place: 'home', equipment: ['dumbbells'], dumbbellRange: range })).toBe(true);
    expect(sanitizeAnswers({ dumbbellRange: range }).dumbbellRange).toEqual(range);
    // A flag on a real span is dropped: those three numbers were typed.
    expect(sanitizeAnswers({ dumbbellRange: { min: 5, max: 50, step: 5, heaviestOnly: true } }).dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });
  });
});
