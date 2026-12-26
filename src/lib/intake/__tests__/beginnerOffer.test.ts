import { describe, expect, it } from 'vitest';
import { PLANS, planById } from '../../../data/plans';
import { SWAP_DATA } from '../../../data/patterns';
import { presetEquipment, type IntakeAnswers } from '../funnel';
import type { ExperienceId, PlaceAnswer } from '../options';
import { mostWorkingSets, NEW_LIFTER_MAX_SETS, offeredTo } from '../beginnerPick';
import { pickPlan } from '../planPick';

// The owner's decision 9 (Dec 20): a brand new lifter is never offered the Classic 5 Day Split;
// they get a beginner plan (SPEC 7.3: new lifters do 2 to 3 sets). An experienced lifter still sees it.
const SPLIT = 'five-day-split';
const offered = (a: IntakeAnswers): string[] => {
  const pick = pickPlan(PLANS, SWAP_DATA, a);
  return pick.kind === 'plan' ? [pick.plan.id, ...pick.others.map((p) => p.id)] : [];
};
const person = (experience: ExperienceId, place: PlaceAnswer, days: IntakeAnswers['days']): IntakeAnswers => ({
  goal: 'muscle', experience, days, minutes: 75, place, equipmentFor: place, equipment: presetEquipment(place), style: 'mix', cardio: 'little',
});

describe('decision 9: the plans offered to a brand new lifter', () => {
  it('never offers the split (first choice or other choices) on any number of days, at any place', () => {
    for (const place of ['full', 'mix', 'hotel', 'home', 'outdoors'] as const) {
      for (const days of [2, 3, 4, 5, 6] as const) expect(offered(person('new', place, days)), `${place}, ${days} days`).not.toContain(SPLIT);
    }
  });

  it('gives the beginner plan first at a full gym, even when 5 days are asked for', () => {
    const pick = pickPlan(PLANS, SWAP_DATA, person('new', 'full', 5));
    expect(pick.kind === 'plan' && pick.plan.id).toBe('beginner-full-body-3-day');
  });

  it('every plan offered to a new lifter asks 2 to 3 working sets at most', () => {
    for (const days of [2, 3, 4, 5, 6] as const) {
      for (const id of offered(person('new', 'full', days))) expect(mostWorkingSets(planById(id)!), id).toBeLessThanOrEqual(NEW_LIFTER_MAX_SETS);
    }
  });

  it('an experienced lifter at a full gym still gets the split for 5 days', () => {
    for (const exp of ['months', '1_2y', '3y', 'break'] as const) {
      const pick = pickPlan(PLANS, SWAP_DATA, person(exp, 'full', 5));
      expect(pick.kind === 'plan' && [pick.plan.id, ...pick.others.map((p) => p.id)], exp).toContain(SPLIT);
    }
    const pick = pickPlan(PLANS, SWAP_DATA, person('3y', 'full', 5));
    expect(pick.kind === 'plan' && pick.plan.id).toBe(SPLIT);
  });

  it('no experience answer (skipped) changes nothing', () => {
    const a = person('3y', 'full', 5);
    delete a.experience;
    expect(offered(a)).toContain(SPLIT);
  });

  it('reads the working sets from the data: the split and the volume builder ask more than 3, the beginner plans do not', () => {
    expect(mostWorkingSets(planById(SPLIT)!)).toBeGreaterThan(NEW_LIFTER_MAX_SETS);
    expect(mostWorkingSets(planById('six-week-volume')!)).toBeGreaterThan(NEW_LIFTER_MAX_SETS);
    for (const id of ['beginner-full-body-3-day', 'no-equipment-3-day', 'hotel-gym-3-day']) expect(mostWorkingSets(planById(id)!), id).toBeLessThanOrEqual(NEW_LIFTER_MAX_SETS);
    expect(offeredTo(planById(SPLIT)!, { experience: 'new' })).toBe(false);
    expect(offeredTo(planById(SPLIT)!, { experience: 'months' })).toBe(true);
  });
});
