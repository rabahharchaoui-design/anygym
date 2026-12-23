// TF1 C: every dumbbell on a rack the app accepts is shown as the weight it is.
import { describe, expect, it } from 'vitest';
import { equipmentSummary } from '../gymPresets';
import { dumbbellRangeProblems, dumbbellsInRange, formatAmount, formatRackAmount, formatRackWeight, parseDumbbellRange } from '../load';

const shownExactly = (w: number) => Number(formatAmount(w)) === w;

describe('typed dumbbell racks only hold weights the app can show exactly (TF1 C)', () => {
  it('refuses a 2.5 to 3.75 lb rack going up by 0.625 (it would show 3.125 lb as 3.1)', () => {
    expect(parseDumbbellRange('2.5', '3.75', '0.625', 'lb')).toBeNull();
    expect(dumbbellRangeProblems('2.5', '3.75', '0.625', 'lb').step).toBe('decimals');
    expect(dumbbellRangeProblems('3.125', '', '', 'lb').min).toBe('decimals');
    expect(dumbbellRangeProblems('', '3.125', '', 'lb').max).toBe('decimals');
    expect(parseDumbbellRange('', '3.125', '', 'lb')).toBeNull();
  });

  it('keeps real kg and lb racks working, and every dumbbell on them shows exactly', () => {
    const racks: [string, string, string, 'kg' | 'lb'][] = [
      ['1', '50', '1', 'kg'], ['2', '40', '2', 'kg'], ['2.5', '50', '2.5', 'kg'], ['1', '10', '0.5', 'kg'],
      ['0.5', '5', '0.25', 'kg'], ['5', '100', '5', 'lb'], ['2.5', '50', '2.5', 'lb'], ['1.25', '25', '1.25', 'lb'],
      ['3', '120', '3', 'lb'], ['1', '20', '1', 'lb'], ['12.5', '52.5', '2.5', 'kg'],
    ];
    for (const [min, max, step, unit] of racks) {
      const range = parseDumbbellRange(min, max, step, unit);
      expect(range, `${min}-${max} by ${step} ${unit}`).not.toBeNull();
      for (const w of dumbbellsInRange(range!)) expect(shownExactly(w), `${w} ${unit}`).toBe(true);
    }
  });

  it('a heaviest typed in the other unit is still a cap on the rack, not a precision problem', () => {
    expect(dumbbellRangeProblems('2', '22.123', '2', 'kg', 'lb').max).toBeUndefined();
  });
});

describe('a rack saved before the 2-decimal rule is still shown exactly (weekly minors 5)', () => {
  it('shows a saved 3-decimal dumbbell as the weight it is, trailing zeros dropped', () => {
    expect(formatRackAmount(3.125)).toBe('3.125');
    expect(formatRackWeight(0.125, 'kg')).toBe('0.125 kg');
    expect(formatRackWeight(3.75, 'lb')).toBe('3.75 lb');
    expect(formatRackAmount(20)).toBe('20');
    expect(formatRackAmount(2.5)).toBe('2.5');
    // Every dumbbell on an old 0.625 lb rack reads exactly.
    for (const w of dumbbellsInRange({ min: 0.625, max: 5, step: 0.625 })) expect(Number(formatRackAmount(w))).toBe(w);
  });

  it('never claims more than 3 decimals: anything finer falls back to the general rule', () => {
    expect(formatRackAmount(1.23456)).toBe(formatAmount(1.23456));
  });

  it('leaves the general formatter as it was (converted numbers still round to 1 decimal)', () => {
    expect(formatAmount(3.125)).toBe('3.1');
    expect(formatAmount(44.0925)).toBe('44.1');
  });
});

describe('the rack in words shows an old 3-decimal rack exactly (weekly minors 5)', () => {
  it('equipmentSummary names 0.625 to 3.125 lb, not 0.6 to 3.1', () => {
    const line = equipmentSummary({ equipment: ['dumbbells'], dumbbellRange: { min: 0.625, max: 3.125, step: 0.625 }, unit: 'lb' });
    expect(line).toContain('0.625 to 3.125 lb');
  });
});
