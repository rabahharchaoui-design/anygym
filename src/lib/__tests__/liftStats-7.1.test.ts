import { describe, expect, it } from 'vitest';
import { barbellLoad, bodyweightLoad, dumbbellLoad, estimatedStrength, liftStats, timedLoad } from '../load';
import type { Load } from '../../db/types';

const lb = (total: number): Load => barbellLoad(45, [(total - 45) / 2], 'none', 'lb')!;
const kg = (total: number): Load => barbellLoad(20, [(total - 20) / 2], 'none', 'kg')!;
const work = (reps: number, load: Load, extra: object = {}) => ({ kind: 'work' as const, reps, load, ...extra });

describe('estimatedStrength (PLAN 7.1: Epley, 1 to 12 reps, rounded down to the plate step)', () => {
  it('one rep is the weight itself', () => {
    expect(estimatedStrength(work(1, lb(225)), 'lb')).toBe(225);
    expect(estimatedStrength(work(1, kg(102.5)), 'kg')).toBe(102.5);
  });
  it('Epley, rounded down to 5 lb', () => {
    // 185 × (1 + 5/30) = 215.83 → 215
    expect(estimatedStrength(work(5, lb(185)), 'lb')).toBe(215);
    // 135 × (1 + 12/30) = 189 → 185
    expect(estimatedStrength(work(12, lb(135)), 'lb')).toBe(185);
  });
  it('rounded down to 2.5 kg', () => {
    // 100 × (1 + 8/30) = 126.67 → 125
    expect(estimatedStrength(work(8, kg(100)), 'kg')).toBe(125);
    // 60 × (1 + 3/30) = 66 → 65
    expect(estimatedStrength(work(3, kg(60)), 'kg')).toBe(65);
  });
  it('12 reps gives one, 13 reps gives none', () => {
    expect(estimatedStrength(work(12, lb(100)), 'lb')).toBe(140);
    expect(estimatedStrength(work(13, lb(100)), 'lb')).toBeNull();
  });
  it('never a guessed number: unsure, warm up, drop, bodyweight, assisted, timed, no reps', () => {
    expect(estimatedStrength(work(5, lb(185), { uncertain: true }), 'lb')).toBeNull();
    expect(estimatedStrength({ kind: 'warmup', reps: 5, load: lb(135) }, 'lb')).toBeNull();
    expect(estimatedStrength({ kind: 'drop', reps: 5, load: lb(135) }, 'lb')).toBeNull();
    expect(estimatedStrength(work(5, bodyweightLoad('lb')), 'lb')).toBeNull();
    expect(estimatedStrength(work(5, bodyweightLoad('lb', 25)), 'lb')).toBeNull();
    expect(estimatedStrength(work(5, lb(185)), 'lb', true)).toBeNull();
    expect(estimatedStrength({ kind: 'work', seconds: 30, load: timedLoad('lb') }, 'lb')).toBeNull();
    expect(estimatedStrength({ kind: 'work', load: lb(185) }, 'lb')).toBeNull();
    expect(estimatedStrength(work(0, lb(185)), 'lb')).toBeNull();
  });
  it('one dumbbell of a pair, converted into the asked unit', () => {
    // 50 lb each × 10: 50 × 1.333 = 66.67 → 65
    expect(estimatedStrength(work(10, dumbbellLoad(50, 'lb')), 'lb')).toBe(65);
    // 100 kg × 1 in lb: 220.46 → 220
    expect(estimatedStrength(work(1, kg(100)), 'lb')).toBe(220);
  });
});

describe('liftStats (one session of one lift)', () => {
  it('best weight, best estimated strength and total lifted, warm ups and unsure sets left out', () => {
    const s = liftStats([{ kind: 'warmup', reps: 10, load: lb(95) }, work(5, lb(185)), work(3, lb(205)), work(8, lb(225), { uncertain: true })], 'lb');
    // 205 × 1.1 = 225.5 → 225; 185 × 1.1667 = 215.8 → 215
    expect(s).toEqual({ best: 205, strength: 225, lifted: 185 * 5 + 205 * 3 });
  });
  it('drop sets count in the total, not in the best weight', () => {
    expect(liftStats([work(5, lb(135)), { kind: 'drop', reps: 8, load: lb(155) }], 'lb')).toEqual({ best: 135, strength: 155, lifted: 135 * 5 + 155 * 8 });
  });
  it('nothing sure gives nulls', () => {
    expect(liftStats([work(5, lb(185), { uncertain: true })], 'lb')).toEqual({ best: null, strength: null, lifted: null });
    expect(liftStats([work(10, bodyweightLoad('lb'))], 'lb')).toEqual({ best: null, strength: null, lifted: null });
  });
  it('a kg session in lb', () => {
    const s = liftStats([work(5, kg(100))], 'lb');
    expect(s.best).toBeCloseTo(220.462, 2);
    expect(s.strength).toBe(255); // 220.46 × 1.1667 = 257.2 → 255
    expect(s.lifted).toBeCloseTo(1102.31, 1);
  });
});
