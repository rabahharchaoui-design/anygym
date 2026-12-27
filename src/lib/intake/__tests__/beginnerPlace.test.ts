import { describe, expect, it } from 'vitest';
import { generate } from '../../../data/generator';
import { SWAP_DATA } from '../../../data/patterns';
import { definitionPlan, planById, PLANS } from '../../../data/plans';
import { estimateDayMinutes, type Plan } from '../../plans';
import { forThisPlace, mostWorkingSets, nearMinutes, NEW_LIFTER_MAX_SETS } from '../beginnerPick';
import { GYM_TYPE_OF, presetEquipment, type IntakeAnswers } from '../funnel';
import { DAYS, EXPERIENCE, GOALS, MINUTES, PLACES, type PlaceAnswer } from '../options';
import { explainPick, fitScore, pickPlan } from '../planPick';
import { planFit } from '../planFit';
import { generatorInputOf } from '../yourPlan';

// Follow up to decision 9 (seen Dec 26): what a brand new lifter is offered fits the kind of place they
// said, the days, SPEC 7.3's 2 to 3 sets and the time, and never "expects some experience"; when no
// curated plan does, the generated plan is the offer.
const answers = (over: Partial<IntakeAnswers> & { place: PlaceAnswer }): IntakeAnswers => ({
  goal: 'muscle', experience: 'new', days: 3, minutes: 60, equipmentFor: over.place, equipment: presetEquipment(over.place), focusPicks: ['balance'], style: 'mix', cardio: 'little', ...over,
});
const average = (p: Plan) => Math.round(p.days.reduce((s, d) => s + estimateDayMinutes(d), 0) / p.days.length);

/** What the reveal shows first, and the plans under "Or pick a curated plan" (Reveal.tsx). */
function offer(a: IntakeAnswers) {
  const pick = pickPlan(PLANS, SWAP_DATA, a);
  const words = pick.kind === 'plan' ? explainPick(pick.plan, a, pick.fit.swapped, pick.fit.noFit.length) : null;
  const curated = pick.kind === 'plan' ? pick.plan : null;
  if (curated && words!.check) return { plan: curated, words, generated: false, others: pick.kind === 'plan' ? pick.others : [] };
  const g = generate(generatorInputOf(a));
  if (!g.ok) return { plan: curated, words, generated: false, others: pick.kind === 'plan' ? pick.others : [] };
  const plan = definitionPlan(g.plan)!;
  const others = pick.kind === 'plan' && !pick.lastResort ? [pick.plan, ...pick.others] : [];
  return { plan, words: explainPick(plan, a, 0, 0, g.applied), generated: true, others };
}

describe('the three offers seen on Dec 26', () => {
  it('a full gym, 3 days, 60 min: a plan built for it, and no hotel or no equipment plan beside it', () => {
    const o = offer(answers({ place: 'full' }));
    expect(o.generated).toBe(true);
    expect(o.others.map((p) => p.id)).toEqual(['beginner-full-body-3-day']);
  });
  it('a hotel gym, stay healthy, 30 min: about 30 min with the gym’s gear, never No Equipment 3 Day at 21', () => {
    const o = offer(answers({ place: 'hotel', goal: 'health', minutes: 30 }));
    expect(o.generated).toBe(true);
    expect(nearMinutes(average(o.plan!), 30)).toBe(true);
    expect(o.others).toEqual([]);
    expect(nearMinutes(21, 30)).toBe(false);
  });
  it('a hotel gym, build muscle: never a plan that expects some experience', () => {
    const o = offer(answers({ place: 'hotel', minutes: 45 }));
    expect(o.generated).toBe(true);
    expect(o.words!.reason).not.toContain('expects some experience');
  });
});

describe('every brand new answer set', () => {
  it('is offered a plan for its place, its days, 2 to 3 sets and near its time', () => {
    let sets = 0;
    let threeDays = 0;
    for (const { id: place } of PLACES) for (const { id: goal } of GOALS) for (const days of DAYS) for (const minutes of MINUTES) {
      const a = answers({ place, goal, days, minutes });
      const o = offer(a);
      const at = `${place} ${goal} ${days} days ${minutes} min`;
      sets++;
      expect(o.plan, at).not.toBeNull();
      const plan = o.plan!;
      expect(mostWorkingSets(plan), at).toBeLessThanOrEqual(NEW_LIFTER_MAX_SETS);
      expect(o.words!.reason, at).not.toContain('expects some experience');
      expect(plan.level, at).toBe('beginner');
      for (const p of o.others) {
        expect(p.level, `${at}: ${p.id}`).toBe('beginner');
        expect(forThisPlace(p, a), `${at}: ${p.id}`).toBe(true);
      }
      if (o.generated) expect(plan.daysPerWeek, at).toBe(days);
      else if (o.words!.check) {
        expect(plan.daysPerWeek, at).toBe(days);
        expect(forThisPlace(plan, a), at).toBe(true);
        expect(nearMinutes(average(plan), minutes), at).toBe(true);
      } else {
        // With nothing to lift no week of 4 or more days can be built: the 3 day plan is offered as the closest, and says so.
        threeDays++;
        expect(GYM_TYPE_OF[place] === 'none' || place === 'home', at).toBe(true);
        expect(days, at).toBeGreaterThanOrEqual(4);
        expect(plan.id, at).toBe('no-equipment-3-day');
        expect(o.words!.summary, at).toContain('Closest: 3 days');
      }
      // Where there is gear, 30 and 45 min are met. 20 can run over (a day keeps 3 moves), and 2 to 3 sets fill
      // less than 60 or 75, as they do anywhere with nothing to lift: the reveal says the real minutes.
      if (o.generated && (minutes === 30 || minutes === 45) && place !== 'home' && place !== 'outdoors') expect(nearMinutes(average(plan), minutes), at).toBe(true);
    }
    expect(sets).toBe(1000);
    expect(threeDays).toBe(240);
  }, 60_000);
});

describe('forThisPlace', () => {
  const none = planById('no-equipment-3-day')!;
  it('a no equipment plan suits a home, or a hotel gym with only a treadmill, but not one with dumbbells', () => {
    expect(forThisPlace(none, answers({ place: 'home', equipment: [] }))).toBe(true);
    expect(forThisPlace(none, answers({ place: 'hotel', equipment: ['treadmill', 'jump_rope'] }))).toBe(true);
    expect(forThisPlace(none, answers({ place: 'home', equipment: ['dumbbells'] }))).toBe(false);
  });
  it('a redo at a gym that does not say its place uses the kind its kit was given for', () => {
    const a = answers({ place: 'full' });
    delete a.place;
    expect(forThisPlace(planById('beginner-full-body-3-day')!, a)).toBe(true);
    expect(forThisPlace(planById('hotel-gym-3-day')!, a)).toBe(false);
  });
  it('when no week can be built from odd gear, another kind of plan is offered as a last resort, in true words', () => {
    const a = answers({ place: 'hotel', days: 5, equipment: ['resistance_bands'] });
    const pick = pickPlan(PLANS, SWAP_DATA, a);
    if (pick.kind !== 'plan') throw new Error('expected a last resort');
    expect(pick.lastResort).toBe(true);
    const w = explainPick(pick.plan, a, pick.fit.swapped, pick.fit.noFit.length);
    expect(w.check).toBe(false);
    expect(w.reason).toContain('It needs no equipment, so it runs here too.');
  });
});

describe('everyone else', () => {
  it('gets the same order as the rule without any of this', () => {
    for (const { id: experience } of EXPERIENCE) {
      if (experience === 'new') continue;
      for (const { id: place } of PLACES) for (const { id: goal } of GOALS) for (const days of DAYS) {
        const a = answers({ place, goal, days, experience });
        const plain = PLANS.map((plan, i) => ({ id: plan.id, i, fits: planFit(SWAP_DATA, plan, a).fits, s: fitScore(plan, a) }))
          .filter((x) => x.fits).sort((x, y) => y.s - x.s || x.i - y.i).map((x) => x.id);
        const pick = pickPlan(PLANS, SWAP_DATA, a);
        expect(pick.kind === 'plan' ? [pick.plan.id, ...pick.others.map((p) => p.id)] : []).toEqual(plain);
        expect('lastResort' in pick).toBe(false);
      }
    }
  }, 60_000);
});
