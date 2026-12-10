// PLAN M19a2 part 2: a Quick workout built from a plan day is never titled as the plan day. The one
// helper every screen reads (History, its detail, the finish screen, Today's resume card, the
// workout's own list, the resume bar).
import { describe, expect, it } from 'vitest';
import { planById } from '../../../data/plans';
import type { Session } from '../../../db/types';
import { dayIdOf } from '../../../lib/plans';
import { isQuickFromPlanDay, quickFromLabel } from '../../../lib/workoutLabel';
import { planDayTitle, workoutShortTitle, workoutTitle } from '../historyWords';

const plan = planById('five-day-split')!;
const day1 = plan.days[0]!;
const base: Session = { id: 's', gymId: 'g', startedAt: 1, endedAt: 2, imported: false };
const planDay: Session = { ...base, planId: plan.id, dayId: dayIdOf(day1) };
const title1 = `Day 1 · ${day1.name}`;
const work = { sets: [{ kind: 'work' as const, primary: ['quads' as const] }] };

describe('workout titles (PLAN M19a2)', () => {
  it('a plan day started from Today keeps "Day 1 · …"', () => {
    expect(workoutTitle(planDay)).toBe(title1);
    expect(planDayTitle(planDay)).toBe(title1);
    expect(workoutShortTitle(planDay)).toBe('Day 1');
  });

  it('a Quick workout built from a plan day is "Quick · from Day 1 · …", also with what was logged', () => {
    const quick: Session = { ...planDay, quickStyle: 'plan' };
    expect(isQuickFromPlanDay(quick)).toBe(true);
    expect(workoutTitle(quick)).toBe(`Quick · from ${title1}`);
    expect(workoutTitle(quick, work)).toBe(`Quick · from ${title1}`);
    expect(planDayTitle(quick)).toBe(quickFromLabel(title1));
    expect(workoutShortTitle(quick)).toBe('Workout');
  });

  it('a Quick workout with no source day is "Quick workout" (or named for what was logged, HT1)', () => {
    const quick: Session = { ...base, quickStyle: 'pump' };
    expect(workoutTitle(quick)).toBe('Quick workout');
    expect(workoutTitle(quick, work)).toBe('Quick · Legs');
    expect(planDayTitle(quick)).toBeUndefined();
    expect(workoutShortTitle(quick)).toBe('Workout');
  });

  it('an old Quick plan workout saved before M19a has no mark: it keeps its old title (never guessed)', () => {
    const old: Session = { ...planDay };
    expect(isQuickFromPlanDay(old)).toBe(false);
    expect(workoutTitle(old)).toBe(title1);
  });

  it('a plan day that is not in the plan any more is no plan day: the Quick rules apply', () => {
    const gone: Session = { ...base, planId: 'no-such-plan', dayId: 'x', quickStyle: 'plan' };
    expect(workoutTitle(gone)).toBe('Quick workout');
  });
});
