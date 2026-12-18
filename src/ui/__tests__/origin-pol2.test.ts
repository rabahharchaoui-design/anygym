// PLAN POL2: the point a popover or sheet grows from, toward its trigger.
import { describe, expect, it } from 'vitest';
import { originCss, originIn } from '../origin';

describe('origin from a rect (PLAN POL2)', () => {
  const box = { left: 100, top: 200, width: 200, height: 80 };

  it('a trigger inside the box: its centre in the box\'s own coordinates', () => {
    expect(originIn({ left: 150, top: 220, width: 40, height: 20 }, box)).toEqual({ x: 70, y: 30 });
  });

  it('a trigger outside the box: the nearest edge (a popover above its badge grows from its bottom)', () => {
    expect(originIn({ left: 260, top: 300, width: 48, height: 48 }, box)).toEqual({ x: 184, y: 80 });
    expect(originIn({ left: 0, top: 0, width: 20, height: 20 }, box)).toEqual({ x: 0, y: 0 });
    expect(originIn({ left: 900, top: 240, width: 20, height: 20 }, box)).toEqual({ x: 200, y: 50 });
  });

  it('as CSS', () => {
    expect(originCss({ x: 12.345, y: 80 })).toBe('12.3px 80px');
  });
});
