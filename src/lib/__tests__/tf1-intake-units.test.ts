// TF1 carry-over 3: a unit flip on About you keeps what the person entered (no drift, sane bounds).
import { describe, expect, it } from 'vitest';
import { BODYWEIGHT_RANGE, HEIGHT_CM, HEIGHT_FT, sanitizeAnswers } from '../intake/funnel';
import { bodyweightAs, heightAs } from '../intake/measureFlip';

describe('bodyweight flips', () => {
  it('shows the entry converted and gives it back exactly, however often it flips', () => {
    for (const entered of [{ value: 155, unit: 'lb' }, { value: 70, unit: 'kg' }, { value: 83.5, unit: 'kg' }, { value: 201.5, unit: 'lb' }] as const) {
      const other = entered.unit === 'kg' ? 'lb' : 'kg';
      const shown = bodyweightAs(entered, other);
      expect(shown.unit).toBe(other);
      for (let i = 0; i < 20; i++) expect(bodyweightAs(entered, other)).toEqual(shown);
      expect(bodyweightAs(entered, entered.unit)).toEqual(entered);
    }
    expect(bodyweightAs({ value: 155, unit: 'lb' }, 'kg')).toEqual({ value: 70.5, unit: 'kg' });
  });
  it('the ends of each range land inside the other range, not clamped away', () => {
    expect(bodyweightAs({ value: BODYWEIGHT_RANGE.kg.max, unit: 'kg' }, 'lb')).toEqual({ value: 551, unit: 'lb' });
    expect(bodyweightAs({ value: BODYWEIGHT_RANGE.kg.min, unit: 'kg' }, 'lb')).toEqual({ value: 66, unit: 'lb' });
    expect(bodyweightAs({ value: BODYWEIGHT_RANGE.lb.max, unit: 'lb' }, 'kg')).toEqual({ value: 250, unit: 'kg' });
    expect(bodyweightAs({ value: BODYWEIGHT_RANGE.lb.min, unit: 'lb' }, 'kg')).toEqual({ value: 30, unit: 'kg' });
  });
});

describe('height flips', () => {
  it('every feet and inches value has its centimeters on the wheel and comes back exactly', () => {
    for (let ft = HEIGHT_FT.min; ft <= HEIGHT_FT.max; ft++)
      for (let inch = 0; inch <= 11; inch++) {
        const cm = heightAs({ unit: 'in', ft, in: inch }, 'cm');
        expect(cm.unit === 'cm' && cm.cm >= HEIGHT_CM.min && cm.cm <= HEIGHT_CM.max, `${ft}'${inch}`).toBe(true);
        expect(heightAs(cm, 'in')).toEqual({ unit: 'in', ft, in: inch });
      }
  });
  it('every centimeter value has its feet and inches on the wheels', () => {
    for (let cm = HEIGHT_CM.min; cm <= HEIGHT_CM.max; cm++) {
      const h = heightAs({ unit: 'cm', cm }, 'in');
      expect(h.unit === 'in' && h.ft >= HEIGHT_FT.min && h.ft <= HEIGHT_FT.max, `${cm} cm`).toBe(true);
    }
  });
  it('a converted entry is saved as a valid answer', () => {
    const units = { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' };
    const out = sanitizeAnswers({ units, height: heightAs({ unit: 'in', ft: 7, in: 11 }, 'cm'), bodyweight: bodyweightAs({ value: 250, unit: 'kg' }, 'lb') });
    expect(out.height).toEqual({ unit: 'cm', cm: 241 });
    expect(out.bodyweight).toEqual({ value: 551, unit: 'lb' });
  });
});
