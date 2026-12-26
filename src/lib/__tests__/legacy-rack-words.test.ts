// A dumbbell saved from a rack made before the 2-decimal rule (3.125 lb) reads as the weight it is
// wherever the saved set is named: set words, the table's cells, records.
import { describe, expect, it } from 'vitest';
import { metricText } from '../../screens/history/lift/liftWords';
import { beatLine } from '../progression';
import { barbellLoad, dumbbellLoad, formatLoadAmount, formatTotal, formatWeight, singleLoad } from '../load';
import { recordsFor } from '../records';
import { lastTimeCell, savedCells, weightCell } from '../setTableWords';
import { formatSession, formatSet, formatTarget } from '../setWords';

const pair = dumbbellLoad(3.125, 'lb');
const one = singleLoad(3.125, 'lb');

describe('a saved 3.125 lb dumbbell', () => {
  it('reads 3.125 in the set words', () => {
    expect(formatSet({ reps: 12, load: pair })).toBe('3.125 lb each × 12');
    expect(formatSet({ reps: 12, load: one })).toBe('3.125 lb × 12');
    expect(formatTarget(pair, [8, 12])).toBe('3.125 lb each × 8 to 12');
    expect(formatSession([{ reps: 12, load: pair }, { reps: 12, load: pair }])).toBe('2 sets × 12 at 3.125 lb each');
  });

  it('reads 3.125 in the table cells, today, saved and last time', () => {
    expect(weightCell('dumbbell_each', pair, [], 'lb')).toBe('3.125');
    expect(savedCells({ reps: 12, load: pair }, 'dumbbell_each', 'lb').weight).toBe('3.125');
    expect(savedCells({ reps: 12, load: one }, 'single', 'lb').weight).toBe('3.125');
    expect(lastTimeCell({ reps: 12, load: pair }, 'lb')).toBe('3.125 × 12');
  });

  it('reads 3.125 in a record', () => {
    const set = (w: number) => ({ kind: 'work' as const, reps: 12, load: dumbbellLoad(w, 'lb') });
    expect(recordsFor('curl', 'Curl', [set(3.125)], [set(2.5)])[0]?.text).toBe('Curl: heaviest ever, 3.125 lb each');
  });

  it('reads 3.125 in the target line and the history chart', () => {
    expect(beatLine({ next: { load: pair, reps: 12, reason: '', kind: 'beat_reps' }, perSet: [] })).toBe('Beat last time: 12 reps at 3.125 lb each');
    expect(metricText('best', 3.125, 'lb', 'dumbbell_each')).toBe('3.125 lb');
  });
});

describe('the precision follows the stored load, never the number alone', () => {
  it('rack precision for dumbbells and one held weight, the general rule for the rest', () => {
    expect(formatLoadAmount(3.125, 'dumbbell_each')).toBe('3.125');
    expect(formatLoadAmount(3.125, 'single')).toBe('3.125');
    expect(formatLoadAmount(3.125, 'barbell')).toBe('3.1');
    expect(formatTotal(1003.125, 'lb', 'single')).toBe('1,003.125 lb');
  });

  it('a converted dumbbell weight still rounds to 1 decimal, and no kind means the general rule', () => {
    expect(formatWeight(44.0924524, 'lb', 'dumbbell_each')).toBe('44.1 lb');
    expect(formatWeight(3.125, 'lb')).toBe('3.1 lb');
    expect(formatTotal(3.125, 'lb')).toBe('3.1 lb');
    const kg = barbellLoad(20, [20], 'none', 'kg')!;
    expect(formatSet({ reps: 5, load: kg })).toBe('60 kg × 5');
  });
});
