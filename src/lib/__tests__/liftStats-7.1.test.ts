import { describe, expect, it } from 'vitest';
import { barbellLoad, bodyweightLoad, dumbbellLoad, estimatedMax, liftStats, strengthEstimate, timedLoad, trendOf } from '../load';
import type { Load } from '../../db/types';

const lb = (total: number): Load => barbellLoad(45, [(total - 45) / 2], 'none', 'lb')!;
const kg = (total: number): Load => barbellLoad(20, [(total - 20) / 2], 'none', 'kg')!;
const work = (reps: number, load: Load, extra: object = {}) => ({ kind: 'work' as const, reps, load, ...extra });

describe('strengthEstimate (PLAN 7.1: SPEC 15\'s one estimate, coach estimatedMax)', () => {
  it('is the coach\'s own function: one rep is the weight, Epley to 10 reps', () => {
    expect(strengthEstimate(work(1, lb(225)), 'lb')).toBe(225);
    expect(strengthEstimate(work(5, lb(185)), 'lb')).toBe(estimatedMax(185, 5));
    expect(strengthEstimate(work(10, lb(100)), 'lb')).toBeCloseTo(100 * (1 + 10 / 30), 9);
  });
  it('switches to Brzycki at 11 reps', () => {
    expect(strengthEstimate(work(11, lb(100)), 'lb')).toBeCloseTo((100 * 36) / (37 - 11), 9);
    expect(strengthEstimate(work(11, lb(100)), 'lb')).toBe(estimatedMax(100, 11));
  });
  it('15 reps gives one, 16 none (the coach would count 16 as 15; the chart says nothing)', () => {
    expect(strengthEstimate(work(15, lb(100)), 'lb')).toBeCloseTo((100 * 36) / 22, 9);
    expect(strengthEstimate(work(16, lb(100)), 'lb')).toBeNull();
  });
  it('none for unsure, warm up, drop, failed, bodyweight, assisted, timed', () => {
    expect(strengthEstimate(work(5, lb(185), { uncertain: true }), 'lb')).toBeNull();
    expect(strengthEstimate({ kind: 'warmup', reps: 5, load: lb(135) }, 'lb')).toBeNull();
    expect(strengthEstimate({ kind: 'drop', reps: 5, load: lb(135) }, 'lb')).toBeNull();
    expect(strengthEstimate(work(0, lb(185)), 'lb')).toBeNull();
    expect(strengthEstimate({ kind: 'work', load: lb(185) }, 'lb')).toBeNull();
    expect(strengthEstimate(work(5, bodyweightLoad('lb')), 'lb')).toBeNull();
    expect(strengthEstimate(work(5, bodyweightLoad('lb', 25)), 'lb')).toBeNull();
    expect(strengthEstimate(work(5, lb(185)), 'lb', true)).toBeNull();
    expect(strengthEstimate({ kind: 'work', seconds: 30, load: timedLoad('lb') }, 'lb')).toBeNull();
  });
  it('one dumbbell of a pair; a kg set compared in lb', () => {
    expect(strengthEstimate(work(10, dumbbellLoad(50, 'lb')), 'lb')).toBe(estimatedMax(50, 10));
    expect(strengthEstimate(work(1, kg(100)), 'lb')).toBeCloseTo(220.462, 2);
  });
});

describe('liftStats (one session of one lift)', () => {
  it('best weight, the best estimate with its set, total lifted; warm ups and unsure sets left out', () => {
    const s = liftStats([{ kind: 'warmup', reps: 10, load: lb(95) }, work(5, lb(185)), work(3, lb(205)), work(8, lb(225), { uncertain: true })], 'lb');
    expect(s.best).toBe(205);
    expect(s.strength).toBe(Math.max(estimatedMax(185, 5)!, estimatedMax(205, 3)!));
    expect(s.strengthSet).toMatchObject({ reps: 3 });
    expect(s.lifted).toBe(185 * 5 + 205 * 3);
  });
  it('drop sets count in the total only', () => {
    const s = liftStats([work(5, lb(135)), { kind: 'drop', reps: 8, load: lb(155) }], 'lb');
    expect([s.best, s.strength, s.lifted]).toEqual([135, estimatedMax(135, 5), 135 * 5 + 155 * 8]);
  });
  it('nothing sure gives nulls', () => {
    expect(liftStats([work(5, lb(185), { uncertain: true })], 'lb')).toEqual({ best: null, strength: null, strengthSet: null, lifted: null });
    expect(liftStats([work(10, bodyweightLoad('lb'))], 'lb')).toEqual({ best: null, strength: null, strengthSet: null, lifted: null });
  });
  it('a kg session in lb', () => {
    const s = liftStats([work(5, kg(100))], 'lb');
    expect(s.best).toBeCloseTo(220.462, 2);
    expect(s.lifted).toBeCloseTo(1102.31, 1);
  });
});

describe('trendOf', () => {
  it('under 1% apart is flat', () => {
    expect(trendOf(200, 201.9)).toBe('flat');
    expect(trendOf(200, 202)).toBe('up');
    expect(trendOf(200, 197)).toBe('down');
  });
});
