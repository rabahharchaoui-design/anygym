// A dumbbell saved from a rack made before the 2-decimal rule (3.125 lb) reads as the weight it is in
// the coach's lines and in an import's file lines; a computed change keeps the general rounding.
import { describe, expect, it } from 'vitest';
import { liftVerdict } from '../coach';
import { changeWords, weightWords } from '../coach/sets';
import type { ImportedSet } from '../import/anygymImportV1';
import { fileLineText, fileSetText, fileWeightText } from '../import/importPlan';
import { dumbbellLoad, singleLoad, type LoadSetup } from '../load';
import { LB, NOW, lift, nov, sess } from './coach/fixtures';

const only = (weight: number): LoadSetup => ({ ...LB, dumbbellRange: { min: weight, max: weight, step: 1 } });

describe('the coach names a real 3.125 lb dumbbell exactly', () => {
  it('a picked weight in plain words', () => {
    expect(weightWords('dumbbell_each', 3.125, 'lb')).toBe('3.125 lb each');
    expect(weightWords('single', 3.125, 'lb')).toBe('3.125 lb');
  });

  it('the heaviest dumbbell or held weight here', () => {
    const at = (load: ReturnType<typeof singleLoad>) => liftVerdict(lift({ setup: only(3.125), sessions: [sess(nov(5), [12, 12, 12], load)] }), [], NOW);
    expect(at(dumbbellLoad(3.125, 'lb'))).toMatchObject({ hold: { reason: 'Holding steady: Heaviest dumbbell here is 3.125 lb: add reps' } });
    expect(at(singleLoad(3.125, 'lb'))).toMatchObject({ hold: { reason: 'Holding steady: Heaviest weight here is 3.125 lb: add reps' } });
  });

  it('other kinds, converted weights and a computed change keep the general rule', () => {
    expect(weightWords('barbell', 3.125, 'lb')).toBe('3.1 lb');
    expect(weightWords('dumbbell_each', 44.0924524, 'lb')).toBe('44.1 lb each');
    expect(changeWords('dumbbell_each', 1.875, 'lb')).toBe('+1.9 lb each');
  });
});

describe("an import's file line names a real 3.125 lb dumbbell exactly", () => {
  const set = (loadType: ImportedSet['loadType']): ImportedSet => ({ kind: 'work', reps: 10, unit: 'lb', uncertain: false, loadType, weight: 3.125 });

  it('a dumbbell each and one held weight', () => {
    expect(fileSetText(set('dumbbell_each'))).toBe('3.125 lb each × 10');
    expect(fileWeightText(set('dumbbell_each'))).toBe('3.125 lb each');
    expect(fileLineText(set('single_weight'))).toBe('10 reps · 3.125 lb');
    expect(fileSetText(set('held_weight'))).toBe('3.125 lb × 10');
  });

  it('a stack, a side of plates and a load type the file does not say keep the general rule', () => {
    expect(fileWeightText(set('stack'))).toBe('3.1 lb');
    expect(fileWeightText(set('barbell_per_side'))).toBe('3.1 lb per side');
    expect(fileWeightText(set('unknown'))).toBe('3.1 lb total');
  });
});
