// TF1 E: the same resistance across units never depends on which load comes first.
import { describe, expect, it } from 'vitest';
import type { Load, Unit } from '../../db/types';
import { dumbbellLoad, sameResistance, stackLoad } from '../load';

const single = (total: number, unit: Unit): Load => ({ kind: 'single', unit, total });

describe('sameResistance across units (TF1 E)', () => {
  it('100.01 lb and 45.37 kg give one answer in both orders', () => {
    const lb = single(100.01, 'lb');
    const kg = single(45.37, 'kg');
    expect(sameResistance(lb, kg)).toBe(sameResistance(kg, lb));
  });

  it('is symmetric over a sweep of kg and lb pairs near each other', () => {
    // Deterministic pseudo-random walk (no flaky seeds): lb weights in 0.01 steps against kg weights
    // in 0.01 steps around the converted value, so the pairs straddle the tolerance edge.
    let seed = 12345;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let mismatches = 0;
    for (let i = 0; i < 4000; i++) {
      const lbValue = Math.round((1 + next() * 600) * 100) / 100;
      const kgValue = Math.round((lbValue * 0.45359237 + (next() - 0.5) * 0.04) * 100) / 100;
      for (const make of [single, (v: number, u: Unit) => dumbbellLoad(v, u), (v: number, u: Unit) => stackLoad(v, u)]) {
        const a = make(lbValue, 'lb');
        const b = make(kgValue, 'kg');
        if (sameResistance(a, b) !== sameResistance(b, a)) mismatches++;
      }
    }
    expect(mismatches).toBe(0);
  });

  it('still matches a real converted pair and still tells clearly different weights apart', () => {
    expect(sameResistance(single(100, 'lb'), single(45.36, 'kg'))).toBe(true);
    expect(sameResistance(single(45.36, 'kg'), single(100, 'lb'))).toBe(true);
    expect(sameResistance(single(225, 'lb'), single(102.5, 'kg'))).toBe(false);
    expect(sameResistance(single(102.5, 'kg'), single(225, 'lb'))).toBe(false);
  });
});
