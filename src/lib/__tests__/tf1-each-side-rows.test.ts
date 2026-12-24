// TF1 carry-over 6 (Dec 24 leftover): the workout day list and Up Next said "3 sets × 8 to 12" for a
// one sided move; they now say "each side", as the exercise card and the plan viewer do.
import { expect, it } from 'vitest';
import { dayWorkout, quickEntry } from '../planWorkout';
import type { Plan } from '../plans';

const plan = {
  id: 'p', name: 'P',
  days: [{ name: 'A', blocks: [
    { kind: 'single', sets: 3, restSec: 60, items: [{ exerciseId: 'single-arm-dumbbell-row', name: 'Single Arm Dumbbell Row', reps: [8, 12], eachSide: true }] },
    { kind: 'single', sets: 4, restSec: 90, items: [{ exerciseId: 'barbell-bench-press', name: 'Bench Press', reps: [6, 8] }] },
  ] }],
} as unknown as Plan;

it('a plan day row of a one sided move says each side; a two sided row is unchanged', () => {
  const [row, bench] = dayWorkout(plan, 0);
  expect(row!.setsText).toBe('3 sets × 8 to 12 each side');
  expect(bench!.setsText).toBe('4 sets × 6 to 8');
});

it('a Quick row (and Up Next) of a one sided move says each side', () => {
  const one = quickEntry('single-arm-dumbbell-row', 'Single Arm Dumbbell Row', 'single', 0, undefined, { sets: 3, reps: [8, 12], restSec: 60 }, true);
  expect(one.setsText).toBe('3 sets × 8 to 12 each side');
  expect(one.line).toBe('3 sets × 8 to 12 each side');
  expect(one.amount).toBe('8 to 12 reps each side');
  expect(one.eachSide).toBe(true);
  const two = quickEntry('barbell-bench-press', 'Bench Press', 'barbell', 0, undefined, { sets: 3, reps: [8, 12], restSec: 60 });
  expect(two.setsText).toBe('3 sets × 8 to 12');
  expect(two.eachSide).toBeUndefined();
});
