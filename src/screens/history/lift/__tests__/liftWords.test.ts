import { describe, expect, it } from 'vitest';
import type { Load } from '../../../../db/types';
import { bodyweightLoad, dumbbellLoad, singleLoad, stackLoad } from '../../../../lib/load';
import { formatSet } from '../../../../lib/setWords';
import { chartNote, metricText } from '../liftWords';

// Grok honesty audit (Dec 17): a chart says a weight the way the workout list says it.
describe('metricText: Best weight in the list\'s words', () => {
  it('weighted bodyweight: the leading plus, as the list ("+45 lb × 8")', () => {
    expect(metricText('best', 45, 'lb', 'bodyweight')).toBe('+45 lb');
    expect(formatSet({ reps: 8, load: bodyweightLoad('lb', 45) })).toBe(`${metricText('best', 45, 'lb', 'bodyweight')} × 8`);
    expect(metricText('best', 20, 'kg', 'bodyweight')).toBe('+20 kg');
  });

  it('assisted (a stack): the same words as the list', () => {
    const load = stackLoad(60, 'lb');
    expect(formatSet({ reps: 8, load })).toBe(`${metricText('best', 60, 'lb', 'stack')} × 8`);
  });

  it('a pair of dumbbells: one dumbbell (the note says so)', () => {
    expect(metricText('best', 50, 'lb', 'dumbbell_each')).toBe('50 lb');
    expect(formatSet({ reps: 10, load: dumbbellLoad(50, 'lb') })).toBe('50 lb each × 10');
  });

  it('one held weight and a barbell: the weight, as the list', () => {
    expect(formatSet({ reps: 10, load: singleLoad(35, 'lb') })).toBe(`${metricText('best', 35, 'lb', 'single')} × 10`);
    expect(formatSet({ reps: 5, load: { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] } as Load })).toBe(`${metricText('best', 185, 'lb', 'barbell')} × 5`);
  });

  it('totals stay totals, never a plus', () => {
    expect(metricText('lifted', 3000, 'lb', 'dumbbell_each')).toBe('3,000 lb');
    expect(metricText('lifted', 720, 'lb', 'bodyweight')).toBe('720 lb');
  });
});

describe('chartNote: how a dumbbell pair is counted', () => {
  it('a pair: one dumbbell under Best weight, both under Total lifted, nothing under the strength trend', () => {
    expect(chartNote('best', 'dumbbell_each')).toBe('Weights are one dumbbell.');
    expect(chartNote('lifted', 'dumbbell_each')).toBe('Counts both dumbbells.');
    expect(chartNote('strength', 'dumbbell_each')).toBeNull();
  });

  it('one held weight, a barbell, bodyweight, a stack, mixed: no dumbbell words', () => {
    for (const k of ['single', 'barbell', 'bodyweight', 'stack', null] as const) for (const m of ['best', 'strength', 'lifted'] as const) expect(chartNote(m, k)).toBeNull();
  });
});
