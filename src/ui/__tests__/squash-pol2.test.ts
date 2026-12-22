// PLAN POL2: the toggle squash keyframes (transform only, stretched on the way, round at the end).
import { describe, expect, it } from 'vitest';
import { SQUASH } from '../motion';
import { squashFrames, translateXOf } from '../squash';

describe('toggle squash (PLAN POL2)', () => {
  it('slides from where it is to where it goes, stretched on the way, ending at scale 1', () => {
    const f = squashFrames(0, 100);
    expect(f.map((k) => Object.keys(k).filter((p) => p !== 'offset'))).toEqual([['transform'], ['transform'], ['transform']]);
    expect(f[0]!.transform).toBe('translateX(0px) scale(1, 1)');
    expect(f[1]!.transform).toBe(`translateX(${100 * SQUASH.peakAt}px) scale(${SQUASH.stretch}, ${SQUASH.squeeze})`);
    expect(f[2]!.transform).toBe('translateX(100px) scale(1, 1)');
    expect(f.map((k) => k.offset)).toEqual([0, SQUASH.peakAt, 1]);
  });

  it('works both ways (right to left)', () => {
    expect(squashFrames(120, 40)[1]!.transform).toBe(`translateX(${120 - 80 * SQUASH.peakAt}px) scale(${SQUASH.stretch}, ${SQUASH.squeeze})`);
  });

  it('the stretch stays subtle and compensated (never fat)', () => {
    expect(SQUASH.stretch).toBeGreaterThanOrEqual(1.12);
    expect(SQUASH.stretch).toBeLessThanOrEqual(1.18);
    expect(SQUASH.squeeze).toBeLessThan(1);
    expect(SQUASH.ms).toBeLessThanOrEqual(280);
  });

  it('reads x from a computed transform', () => {
    expect(translateXOf('none')).toBe(0);
    expect(translateXOf('matrix(1, 0, 0, 1, 42.5, 0)')).toBe(42.5);
    expect(translateXOf('matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 17, 0, 0, 1)')).toBe(17);
  });
});
