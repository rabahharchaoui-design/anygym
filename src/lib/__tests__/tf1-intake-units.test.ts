// TF1 carry-over 3: a unit flip on About you keeps what the person entered (no drift, sane bounds).
import { describe, expect, it } from 'vitest';
import { BODYWEIGHT_RANGE, HEIGHT_CM, HEIGHT_FT, parseDraft, sanitizeAnswers, serializeDraft, setAnswer } from '../intake/funnel';
import type { IntakeAnswers } from '../intake/answers';
import { bodyweightAs, bodyweightOrigin, heightAs, heightOrigin } from '../intake/measureFlip';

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

// TF1 review c: the person's own entry rides with the draft answers (`entered`), so leaving the step
// and coming back still flips to the exact value; an edit becomes the new original. Never on the profile.
describe('the entry kept with the draft', () => {
  const units = { weight: 'kg', distance: 'km', measure: 'cm', body: 'male' } as const;
  const leave = (a: IntakeAnswers): IntakeAnswers => parseDraft(serializeDraft({ step: 'about', answers: a }))!.answers;
  it('spin 171 cm, flip, leave, come back, flip back: 171 cm, not 170', () => {
    let a: IntakeAnswers = setAnswer({ units }, 'height', { unit: 'cm', cm: 171 });
    a = setAnswer(a, 'height', heightAs(heightOrigin(a.entered?.height, a.height!), 'in'));
    expect(a.height).toEqual({ unit: 'in', ft: 5, in: 7 });
    a = leave(a);
    expect(a.entered?.height).toEqual({ unit: 'cm', cm: 171 });
    a = setAnswer(a, 'height', heightAs(heightOrigin(a.entered?.height, a.height!), 'cm'));
    expect(a.height).toEqual({ unit: 'cm', cm: 171 });
  });
  it('a value the person then edits becomes the new original', () => {
    let a: IntakeAnswers = setAnswer({ units }, 'height', { unit: 'cm', cm: 171 });
    a = setAnswer(a, 'height', heightAs(heightOrigin(a.entered?.height, a.height!), 'in'));
    a = setAnswer(leave(a), 'height', { unit: 'in', ft: 5, in: 9 });
    expect(a.entered?.height).toEqual({ unit: 'in', ft: 5, in: 9 });
    expect(heightAs(heightOrigin(a.entered?.height, a.height!), 'cm')).toEqual({ unit: 'cm', cm: 175 });
  });
  it('bodyweight the same way; a stale entry that no longer matches is ignored', () => {
    let a: IntakeAnswers = setAnswer({ units }, 'bodyweight', { value: 70, unit: 'kg' });
    a = leave(setAnswer(a, 'bodyweight', bodyweightAs(bodyweightOrigin(a.entered?.bodyweight, a.bodyweight!), 'lb')));
    expect(a.bodyweight).toEqual({ value: 154.5, unit: 'lb' });
    expect(bodyweightAs(bodyweightOrigin(a.entered?.bodyweight, a.bodyweight!), 'kg')).toEqual({ value: 70, unit: 'kg' });
    expect(heightOrigin({ unit: 'cm', cm: 150 }, { unit: 'in', ft: 6, in: 0 })).toEqual({ unit: 'in', ft: 6, in: 0 });
  });
});
