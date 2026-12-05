// PLAN M18b: the confetti burst and the ring sweep are pure, seeded and transform only.
import { describe, expect, it } from 'vitest';
import { confettiColors, confettiPieces } from '../celebrate/confetti';
import { ringHalves, sweepFrames } from '../ringSweep';

describe('confetti', () => {
  it('60 / 25 / 15: white, titanium, ice', () => {
    const c = confettiColors(40);
    expect(c).toHaveLength(40);
    expect(c.filter((x) => x === 'white')).toHaveLength(24);
    expect(c.filter((x) => x === 'titanium')).toHaveLength(10);
    expect(c.filter((x) => x === 'ice')).toHaveLength(6);
  });
  it('rectangles and squares only, seeded, transform and opacity frames, ending off screen and faded', () => {
    const a = confettiPieces(40, 393, 852);
    expect(confettiPieces(40, 393, 852)).toEqual(a);
    for (const p of a) {
      expect(p.w).toBeGreaterThan(0);
      expect(p.h).toBeGreaterThanOrEqual(p.w);
      expect(Object.keys(p.frames[0]!).sort()).toEqual(['offset', 'opacity', 'transform']);
      const last = p.frames.at(-1)!;
      expect(last.offset).toBe(1);
      expect(last.opacity).toBe(0);
      const y = Number(/translate3d\([^,]+, (-?[\d.]+)px/.exec(last.transform)![1]);
      expect(y).toBeGreaterThan(852); // past the foot of the screen from the headline
    }
    expect(a.some((p) => p.w === p.h)).toBe(true);
    expect(a.some((p) => p.w !== p.h)).toBe(true);
  });
});

describe('ring sweep', () => {
  it('splits the angle into the right half then the left', () => {
    expect(ringHalves(0.25)).toEqual({ right: 90, left: 0 });
    expect(ringHalves(0.75)).toEqual({ right: 180, left: 90 });
    expect(ringHalves(1)).toEqual({ right: 180, left: 180 });
    expect(ringHalves(-1)).toEqual({ right: 0, left: 0 });
    expect(ringHalves(Number.NaN)).toEqual({ right: 0, left: 0 });
  });
  it('eases out from empty to the fraction, never past it, never backwards', () => {
    const f = sweepFrames(0.75);
    expect(f[0]).toEqual({ offset: 0, right: 0, left: 0 });
    expect(f.at(-1)).toEqual({ offset: 1, right: 180, left: 90 });
    for (let i = 1; i < f.length; i++) expect(f[i]!.right + f[i]!.left).toBeGreaterThanOrEqual(f[i - 1]!.right + f[i - 1]!.left);
    // Ease out: more than half the sweep in the first third.
    expect(f[4]!.right + f[4]!.left).toBeGreaterThan(270 / 2);
  });
});
