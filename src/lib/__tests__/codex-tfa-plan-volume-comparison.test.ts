import { expect, it } from 'vitest';
import { lastComparable, vsLastPercent, type ComparableWorkout } from '../vsLast';

const workout = (id: string, startedAt: number, lifted: number, exercises: string[]): ComparableWorkout => ({
  id, startedAt, lifted, exercises, counts: true, planId: 'plan', dayId: 'push',
});

// audit-audit-commits-20261130-2.md finding 1, fixed in PLAN R7 (3); SPEC 0.1 and 17: compare only a true last time.
it('does not claim a volume increase against a partial plan day', () => {
  const partial = workout('partial', 1, 1000, ['bench']);
  const full = workout('full', 2, 5000, ['bench', 'press']);
  expect(vsLastPercent(full, [partial])).toBeNull();
});

// audit-audit-commits-20261130-2.md finding 1, fixed in PLAN R7 (3); a swapped lift is not the same logged work.
it('skips a swapped plan day and compares the latest matching logged lifts', () => {
  const matching = workout('matching', 1, 4000, ['press', 'bench']);
  const swapped = workout('swapped', 2, 1000, ['bench', 'fly']);
  const full = workout('full', 3, 5000, ['bench', 'press']);
  expect(lastComparable(full, [matching, swapped])?.id).toBe('matching');
  expect(vsLastPercent(full, [matching, swapped])).toBe(25);
});
