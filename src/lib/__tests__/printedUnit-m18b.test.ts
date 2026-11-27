import { describe, expect, it } from 'vitest';
import { splitPrinted } from '../printedUnit';

describe('splitPrinted', () => {
  it('the last word is the unit', () => {
    expect(splitPrinted('58,320 lb')).toEqual(['58,320', 'lb']);
    expect(splitPrinted('45 min')).toEqual(['45', 'min']);
    expect(splitPrinted('123M lb')).toEqual(['123M', 'lb']);
    expect(splitPrinted('6:11 /km')).toEqual(['6:11', '/km']);
    expect(splitPrinted('Over 4 h')).toEqual(['Over 4', 'h']);
  });
  it('one word: no unit', () => {
    expect(splitPrinted('12')).toEqual(['12', '']);
    expect(splitPrinted('')).toEqual(['', '']);
  });
});
