// PLAN M18b: "+X% vs last time" only against a true last time, and never "+0%".
import { describe, expect, it } from 'vitest';
import { percentMore } from '../load';
import { lastComparable, vsLastPercent, type ComparableWorkout } from '../vsLast';

const w = (id: string, startedAt: number, lifted: number, extra: Partial<ComparableWorkout> = {}): ComparableWorkout => ({ id, startedAt, counts: true, exercises: ['squat', 'bench'], lifted, ...extra });

describe('percentMore', () => {
  it('whole percent, rounded down', () => {
    expect(percentMore(1120, 1000)).toBe(12);
    expect(percentMore(1199.9, 1000)).toBe(19);
    expect(percentMore(2000, 1000)).toBe(100);
  });
  it('nothing true to say: null, never 0', () => {
    expect(percentMore(1000, 1000)).toBeNull();
    expect(percentMore(900, 1000)).toBeNull();
    expect(percentMore(1005, 1000)).toBeNull(); // 0.5%: under 1
    expect(percentMore(100, 0)).toBeNull();
    expect(percentMore(Number.NaN, 10)).toBeNull();
  });
  it('exact over floats (0.1 + 0.2 style totals)', () => {
    expect(percentMore(110.00000000000001, 100)).toBe(10);
    expect(percentMore(1.1, 1)).toBe(10);
  });
});

describe('lastComparable / vsLastPercent', () => {
  it('the same lifts off a plan: the latest earlier one', () => {
    const now = w('c', 30, 1200);
    const all = [w('a', 10, 900), w('b', 20, 1000), now];
    expect(lastComparable(now, all)?.id).toBe('b');
    expect(vsLastPercent(now, all)).toBe(20);
  });
  it('a different list of lifts is not the same workout', () => {
    const now = w('c', 30, 1200);
    expect(vsLastPercent(now, [w('b', 20, 1000, { exercises: ['squat'] }), now])).toBeNull();
    expect(vsLastPercent(now, [w('b', 20, 1000, { exercises: ['squat', 'bench', 'row'] }), now])).toBeNull();
  });
  it('a plan day compares with the same day of the same plan family only', () => {
    const same = (a: string, b: string) => a.split('~')[0] === b.split('~')[0];
    const now = w('c', 30, 1500, { planId: 'ppl~tuned', dayId: 'push', exercises: ['bench'] });
    const all = [w('a', 10, 1000, { planId: 'ppl', dayId: 'push', exercises: ['press'] }), w('b', 20, 800, { planId: 'ppl', dayId: 'pull' }), now];
    expect(lastComparable(now, all, same)?.id).toBe('a');
    expect(vsLastPercent(now, all, same)).toBe(50);
    // A quick workout with the same lifts is not that plan day.
    expect(vsLastPercent(now, [w('q', 25, 100, { exercises: ['bench'] }), now], same)).toBeNull();
    expect(vsLastPercent(w('q2', 40, 200, { exercises: ['bench'] }), [now], same)).toBeNull();
  });
  it('only earlier workouts that count; not this one, not a later one, not imported or warm ups only', () => {
    const now = w('c', 30, 1200);
    expect(vsLastPercent(now, [now])).toBeNull();
    expect(vsLastPercent(now, [w('later', 40, 100), now])).toBeNull();
    expect(vsLastPercent(now, [w('imp', 20, 100, { counts: false }), now])).toBeNull();
    expect(vsLastPercent({ ...now, counts: false }, [w('b', 20, 100), now])).toBeNull();
  });
  it('a lower or equal total, or nothing lifted last time: no line', () => {
    const now = w('c', 30, 1000);
    expect(vsLastPercent(now, [w('b', 20, 1000)])).toBeNull();
    expect(vsLastPercent(now, [w('b', 20, 1100)])).toBeNull();
    expect(vsLastPercent(now, [w('b', 20, 0)])).toBeNull();
    expect(vsLastPercent({ ...now, exercises: [] }, [w('b', 20, 10, { exercises: [] })])).toBeNull();
  });
});
