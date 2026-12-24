import { describe, expect, it } from 'vitest';
import { placeOfGym } from '../gymPlace';

// TF1 decision 13: a gym's place as the redo reads it; review Dec 21: type 'none' is never assumed outdoors.
describe('placeOfGym', () => {
  it('full, hotel and home say their place for sure', () => {
    expect(placeOfGym({ type: 'full' })).toBe('full');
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
