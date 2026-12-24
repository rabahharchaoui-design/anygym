import { describe, expect, it } from 'vitest';
import { kitPlaceOf, placeOfGym } from '../gymPlace';
import { presetEquipment, setAnswer, type IntakeAnswers } from '../funnel';

// TF1 decision 13: a gym's place as the redo reads it; review Dec 21: type 'none' is never assumed outdoors.
describe('placeOfGym', () => {
  it('hotel and home say their place for sure', () => {
    expect(placeOfGym({ type: 'hotel' })).toBe('hotel');
    expect(placeOfGym({ type: 'home' })).toBe('home');
  });
  it('a no-equipment gym says nothing unless outdoors was recorded', () => {
    expect(placeOfGym({ type: 'none' })).toBeUndefined();
    expect(placeOfGym({ type: 'none', place: 'outdoors' })).toBe('outdoors');
  });
  it('a recorded mix on a full gym is kept', () => {
    expect(placeOfGym({ type: 'full', place: 'mix' })).toBe('mix');
  });
  it('a record that does not fit the kind, or is not a place, is ignored', () => {
    expect(placeOfGym({ type: 'none', place: 'full' })).toBeUndefined();
    expect(placeOfGym({ type: 'hotel', place: 'home' })).toBe('hotel');
    expect(placeOfGym({ type: 'none', place: 'moon' as never })).toBeUndefined();
  });
});

// Round 2 (tester, Dec 24): a full gym with no record may have been "Mix of everything": no guess.
describe('placeOfGym, only where certain', () => {
  it('only hotel and home are certain without a record; full and none are not', () => {
    expect(placeOfGym({ type: 'full' })).toBeUndefined();
    expect(placeOfGym({ type: 'none' })).toBeUndefined();
    expect(placeOfGym({ type: 'full', place: 'full' })).toBe('full');
  });
});

describe('a redo at a gym whose place is unsaid keeps its kit when the place is answered', () => {
  const kit = ['barbell_rack', 'leg_press'] as const;
  const start = (type: 'full' | 'none'): IntakeAnswers => ({ goal: 'muscle', equipment: [...kit], equipmentFor: kitPlaceOf({ type }) });
  it('Full gym or Mix of everything at a full gym keeps the gym kit and rack', () => {
    for (const place of ['full', 'mix'] as const) {
      const a = { ...start('full'), dumbbellRange: { min: 5, max: 60, step: 5 } };
      const next = setAnswer(a, 'place', place);
      expect(next.place).toBe(place);
      expect(next.equipment, place).toEqual([...kit]);
      expect(next.dumbbellRange).toEqual({ min: 5, max: 60, step: 5 });
    }
  });
  it('a place of another kind still starts from that place preset, as before', () => {
    const next = setAnswer(start('full'), 'place', 'hotel');
    expect(next.equipment).toEqual(presetEquipment('hotel'));
  });
});
