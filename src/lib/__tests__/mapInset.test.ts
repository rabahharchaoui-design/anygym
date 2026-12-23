import { describe, expect, it } from 'vitest';
import { coverInset, insetPx, mapInset, mapPadding, sameInset } from '../mapInset';

// MapLibre's EdgeInsets throws on NaN or a negative side: nothing that reaches the map may be either.
const safe = (n: number) => Number.isFinite(n) && n >= 0 && Number.isInteger(n);

describe('insetPx', () => {
  it('keeps a real length, rounded to whole pixels', () => {
    expect(insetPx(0)).toBe(0);
    expect(insetPx(56)).toBe(56);
    expect(insetPx(55.6)).toBe(56);
  });
  it('NaN, undefined, null, Infinity and objects become 0', () => {
    for (const v of [NaN, undefined, null, Infinity, -Infinity, {}, [], true]) expect(insetPx(v)).toBe(0);
  });
  it('a negative length (a bar scrolled above the screen) becomes 0', () => {
    expect(insetPx(-8)).toBe(0);
    expect(insetPx(-0.4)).toBe(0);
  });
  it('a pixel string is read, any other string is 0', () => {
    expect(insetPx('12px')).toBe(12);
    expect(insetPx(' 12 ')).toBe(12);
    expect(insetPx('-12px')).toBe(0);
    for (const v of ['', 'auto', '12em', 'calc(1px + 2px)', '12px 4px', 'NaN']) expect(insetPx(v)).toBe(0);
  });
});

describe('coverInset', () => {
  it('the bars of a 437 px screen: the title ends at 64, the controls start at 300', () => {
    expect(coverInset(64, 300, 437)).toEqual({ top: 64, bottom: 137 });
  });
  it('the title scrolled above the screen (320 wide, 130% text) covers nothing: top 0, not -8', () => {
    expect(coverInset(-8, 56, 437)).toEqual({ top: 0, bottom: 381 });
  });
  it('controls below the screen cover nothing at the foot', () => {
    expect(coverInset(64, 500, 437)).toEqual({ top: 64, bottom: 0 });
  });
  it('before anything is measured (no element): 0 and 0', () => {
    expect(coverInset(undefined, undefined, 437)).toEqual({ top: 0, bottom: 0 });
    expect(coverInset(NaN, NaN, NaN)).toEqual({ top: 0, bottom: 0 });
  });
});

describe('mapInset and mapPadding', () => {
  it('mapInset adds the room under (the stat row) to a safe bottom', () => {
    expect(mapInset(64, 120, 40)).toEqual({ top: 64, bottom: 160 });
    expect(mapInset(-3, undefined, NaN)).toEqual({ top: 0, bottom: 0 });
  });
  it('the padding the map gets is always four safe numbers', () => {
    const bad: unknown[] = [NaN, undefined, null, -10, '12px', 'x', Infinity];
    for (const top of bad)
      for (const bottom of bad) {
        const p = mapPadding({ top, bottom } as never);
        expect([p.top, p.bottom, p.left, p.right].every(safe)).toBe(true);
      }
    expect(mapPadding(null)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });
  it('extra room goes on every side (a finished route fitted with 28 px around it)', () => {
    expect(mapPadding({ top: 10, bottom: 48 }, 28)).toEqual({ top: 38, bottom: 76, left: 28, right: 28 });
    expect(mapPadding({ top: -5, bottom: 48 }, -28)).toEqual({ top: 0, bottom: 48, left: 0, right: 0 });
  });
  it('sameInset compares both sides', () => {
    expect(sameInset({ top: 1, bottom: 2 }, { top: 1, bottom: 2 })).toBe(true);
    expect(sameInset({ top: 1, bottom: 2 }, { top: 1, bottom: 3 })).toBe(false);
  });
});
