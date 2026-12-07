// PLAN YOU1: the You tab's name: trim, collapse, the 24 character limit, the first word, the monogram.
import { describe, expect, it } from 'vitest';
import { NAME_MAX, cleanName, displayName, monogram } from '../profileName';

describe('cleanName', () => {
  it('trims and collapses spaces', () => {
    expect(cleanName('  Mira   Okafor  ')).toBe('Mira Okafor');
    expect(cleanName('Mira\t\nOkafor')).toBe('Mira Okafor');
  });
  it('empty, spaces only, null and undefined are no name', () => {
    for (const v of ['', '   ', null, undefined]) expect(cleanName(v)).toBe('');
  });
  it(`keeps at most ${NAME_MAX} characters, counted as the person sees them`, () => {
    expect(NAME_MAX).toBe(24);
    expect(cleanName('x'.repeat(40))).toBe('x'.repeat(24));
    // Accented letters written as two code points count once.
    const e = 'é';
    expect(cleanName(e.repeat(30))).toBe(e.repeat(24));
    // A cut that lands after a space never leaves a trailing space.
    expect(cleanName(`${'a'.repeat(23)} bcd`)).toBe('a'.repeat(23));
  });
});

describe('displayName', () => {
  it('the first word of the name', () => {
    expect(displayName('Mira Okafor')).toBe('Mira');
    expect(displayName('  mira  ')).toBe('mira');
    expect(displayName('Aleksandr-Konstantin')).toBe('Aleksandr-Konstantin');
  });
  it('"You" when there is no name', () => {
    for (const v of ['', '  ', null, undefined]) expect(displayName(v)).toBe('You');
  });
  it('a name saved before the limit (up to 40) shows at most 24 characters', () => {
    expect(displayName('y'.repeat(40))).toBe('y'.repeat(24));
  });
});

describe('monogram', () => {
  it('the first letter, upper case', () => {
    expect(monogram('mira')).toBe('M');
    expect(monogram('Aleksandr-Konstantin Petrov')).toBe('A');
  });
  it('accents and other scripts', () => {
    expect(monogram('élodie')).toBe('É');
    expect(monogram('élodie')).toBe('É');
    expect(monogram('张伟')).toBe('张');
    expect(monogram('ольга')).toBe('О');
    expect(monogram('محمد')).toBe('م');
    expect(monogram('ßigrid')).toBe('ß');
  });
  it('skips what is not a letter at the start, and has none when there is no letter', () => {
    expect(monogram('😀Mira')).toBe('M');
    expect(monogram('😀')).toBeNull();
    expect(monogram('👩🏽‍💻')).toBeNull();
    expect(monogram('123')).toBeNull();
    expect(monogram('')).toBeNull();
    expect(monogram(undefined)).toBeNull();
  });
});
