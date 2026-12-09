// PLAN M19a bug 1: a Quick workout, also one built from the plan's day ("Your plan" in Quick, "Got N
// min?"), never counts for the plan. Pure: read from what the saved workout holds.
import { describe, expect, it } from 'vitest';
import { countsForPlan, QUICK_PLAN_STYLE } from '../finishPlan';

describe('countsForPlan (PLAN M19a)', () => {
  it('a plan day started as one counts', () => {
    expect(countsForPlan({ planId: 'five-day-split', dayId: '1' })).toBe(true);
  });

  it('a plan day built in Quick never counts', () => {
    expect(QUICK_PLAN_STYLE).toBe('plan');
    expect(countsForPlan({ planId: 'five-day-split', dayId: '1', quickStyle: QUICK_PLAN_STYLE })).toBe(false);
  });

  it('any other Quick workout never counts, with or without a plan in use', () => {
    expect(countsForPlan({ quickStyle: 'pump' })).toBe(false);
    expect(countsForPlan({ quickStyle: 'focus:chest' })).toBe(false);
    expect(countsForPlan({})).toBe(false);
  });

  it('a workout with no day, or no plan, never counts', () => {
    expect(countsForPlan({ planId: 'five-day-split' })).toBe(false);
    expect(countsForPlan({ dayId: '1' })).toBe(false);
  });
});
