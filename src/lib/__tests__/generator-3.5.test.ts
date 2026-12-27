// PLAN 3.5: the plan generator (SPEC 7.3, 7.4): tables for the split and the prescriptions, and the time picked.
import { describe, expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { definitionPlan } from '../../data/plans';
import { profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { EFFORT, FAMILY_OF, PRESCRIPTION, splitFor } from '../generatorRules';
import { isCompound, restFor } from '../order';
import { estimateDayMinutes } from '../plans';
import { patternOf, type Pattern } from '../swap';
import { DAYS, MINUTES, type ExperienceId, type GoalId } from '../intake/options';
import { FULL, HOTEL, NOTHING, ok, itemsOf, blocksOf, CANDIDATE } from './generatorKit';
import { vi as viTimeout } from 'vitest';
// PLAN 3.6u: a heavy test file (the GitHub runner is six to eight times slower than a laptop). An explicit limit
// sized for the runner, never a retry.
viTimeout.setConfig({ testTimeout: 30_000 });

describe('SPEC 7.3 split by days per week', () => {
  it.each([
    [2, ['Full body A', 'Full body B']],
    [3, ['Full body A', 'Full body B', 'Full body C']],
    [4, ['Upper A', 'Lower A', 'Upper B', 'Lower B']],
    [5, ['Upper', 'Lower', 'Push', 'Pull', 'Legs']],
    [6, ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B']],
  ] as const)('%i days: %j', (days, names) => {
    const plan = ok({ goals: ['muscle'], experience: '1_2y', days, minutes: 75, gym: FULL });
    expect(plan.days.map((d) => d.name)).toEqual(names);
    expect(plan.daysPerWeek).toBe(days);
    expect(plan.progressionMode).toBe('double');
    expect(splitFor(days).days.map((d) => d.name)).toEqual(names);
  });
  it('anything else is 3 days', () => {
    expect(ok({ goals: ['muscle'], days: 9, gym: FULL }).days).toHaveLength(3);
    expect(ok({ goals: ['muscle'], gym: FULL }).days).toHaveLength(3);
  });
  it('weekly balance on a full gym: legs every week, push and pull roughly equal, big muscles about twice a week', () => {
    const PUSH = new Set<Pattern>(['horizontal push', 'vertical push', 'chest isolation', 'triceps', 'lateral delt']);
    const PULL = new Set<Pattern>(['horizontal pull', 'vertical pull', 'rear delt', 'biceps']);
    const LEGS = new Set<Pattern>(['squat', 'hinge', 'lunge', 'quads isolation', 'hamstrings isolation', 'glutes', 'calves']);
    for (const days of DAYS) {
      const plan = ok({ goals: ['muscle'], experience: '1_2y', days, minutes: 75, gym: FULL });
      const sets = (s: ReadonlySet<Pattern>) =>
        plan.days.flatMap((d) => d.blocks.flatMap((b) => (b.type === 'single' ? [{ id: b.id, sets: b.sets }] : b.items.map((i) => ({ id: i.id, sets: b.sets }))))).filter((x) => s.has(patternOf(SWAP_DATA, x.id)!)).reduce((n, x) => n + x.sets, 0);
      expect(sets(LEGS), `${days} days legs`).toBeGreaterThan(0);
      const push = sets(PUSH);
      const pull = sets(PULL);
      expect(Math.abs(push - pull) / Math.max(push, pull), `${days} days push ${push} pull ${pull}`).toBeLessThanOrEqual(0.5);
      // Chest and back: on at least two days (about twice a week) from 3 days up.
      const daysWith = (ps: Pattern[]) => plan.days.filter((d) => d.blocks.some((b) => (b.type === 'single' ? [b] : b.items).some((i) => ps.includes(patternOf(SWAP_DATA, i.id)!)))).length;
      if (days >= 3) {
        expect(daysWith(['horizontal push', 'chest isolation'])).toBeGreaterThanOrEqual(2);
        expect(daysWith(['horizontal pull', 'vertical pull'])).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('SPEC 7.3 reps, rest and sets by goal and level', () => {
  const firstBlocks = (goal: GoalId, experience: ExperienceId = '1_2y') => blocksOf(ok({ goals: [goal], experience, days: 3, minutes: 75, gym: FULL }));
  it.each([
    ['muscle', [8, 12], [10, 15], 60],
    ['tone', [8, 12], [10, 15], 60],
    ['strength', [4, 6], [8, 10], 90],
    ['fat_loss', [10, 15], [10, 15], 45],
    ['health', [8, 12], [8, 12], 75],
    ['race', [8, 12], [8, 12], 75],
    ['comeback', [8, 12], [8, 12], 75],
    ['athletic', [5, 8], [8, 12], 75],
  ] as const)('%s: compounds %j, accessories %j at %i s rest; compound rest never below SPEC 22 rule 6', (goal, compound, accessory, accRest) => {
    const fam = FAMILY_OF[goal];
    for (const b of firstBlocks(goal)) {
      for (const it of b.type === 'single' ? [b] : b.items) {
        if (it.seconds) continue;
        const p = profileFor(it.id);
        if (isCompound(p)) {
          expect(it.reps, it.id).toEqual(compound);
          if (b.type === 'single') expect(b.restSec, it.id).toBeGreaterThanOrEqual(PRESCRIPTION[fam].compoundRest);
          const body = (CANDIDATE.get(it.id)?.requires ?? []).every((g) => g.every((e) => e === 'flat_bench' || e === 'adjustable_bench' || e === 'pull_up_bar' || e === 'dip_station'));
          if (!body) expect(b.restSec, it.id).toBeGreaterThanOrEqual(restFor(p, fam === 'strength' ? 'strength' : 'muscle'));
        } else {
          expect(it.reps, it.id).toEqual(accessory);
          expect(b.restSec, it.id).toBe(accRest);
        }
      }
    }
  });
  it('strength: heavy compounds rest 3 min, never paired (rule 5 and 6)', () => {
    const plan = ok({ goals: ['strength'], experience: '3y', days: 3, minutes: 75, gym: FULL });
    expect(blocksOf(plan).some((b) => b.type === 'superset')).toBe(false);
    const squat = blocksOf(plan).find((b) => b.type === 'single' && b.id === 'barbell-back-squat');
    expect(squat && squat.type === 'single' ? squat.restSec : 0).toBe(180);
  });
  it.each([
    ['new', 3, 2],
    ['months', 3, 3],
    ['1_2y', 3, 3],
    ['break', 3, 3],
    ['3y', 4, 3],
  ] as const)('%s lifters: %i sets on compounds, %i on the rest', (experience, c, a) => {
    for (const b of firstBlocks('muscle', experience)) {
      const items = b.type === 'single' ? [b] : b.items;
      const compound = items.some((it) => isCompound(profileFor(it.id)));
      expect(b.sets, items[0]!.id).toBe(compound ? c : a);
    }
  });
  it('fat loss adds a 10 min finisher with gear the gym has; athletic a conditioning one; none for muscle', () => {
    expect(ok({ goals: ['fat_loss'], days: 3, gym: HOTEL, cardioFavorites: ['bike'] }).days.every((d) => d.finisher?.name === 'Bike' && d.finisher.minutes === 10)).toBe(true);
    expect(ok({ goals: ['fat_loss'], days: 3, gym: NOTHING }).days[0]!.finisher).toEqual({ name: 'Bodyweight circuit', minutes: 10, requires: [] });
    expect(ok({ goals: ['athletic'], days: 3, gym: HOTEL }).days[0]!.finisher).toEqual({ name: 'Treadmill intervals', minutes: 10, requires: [['treadmill']] });
    expect(ok({ goals: ['muscle'], days: 3, gym: FULL }).days.some((d) => d.finisher)).toBe(false);
  });
  it('effort in plain words (SPEC 22 rule 8): newer lifters 2 to 3 reps left on everything', () => {
    for (const it of itemsOf(ok({ goals: ['muscle'], experience: 'new', days: 3, gym: FULL }))) if (!it.seconds) expect(it.note).toBe(EFFORT.newer);
    for (const it of itemsOf(ok({ goals: ['muscle'], experience: '3y', days: 3, gym: FULL }))) {
      if (it.seconds) continue;
      expect(it.note).toBe(isCompound(profileFor(it.id)) ? EFFORT.compound : EFFORT.isolation);
    }
  });
});

describe('the time picked (SPEC 7.4)', () => {
  it.each(MINUTES.filter((m) => m < 75))('%i min: every day fits, or is trimmed down to its floor', (minutes) => {
    for (const days of DAYS) {
      for (const goal of ['muscle', 'strength', 'fat_loss'] as const) {
        const r = generate({ goals: [goal], experience: '3y', days, minutes, gym: FULL });
        expect(r.ok).toBe(true);
        if (!r.ok) continue;
        const plan = definitionPlan({ ...r.plan, id: `mine-${days}-${minutes}` })!;
        plan.days.forEach((d, i) => {
          const m = estimateDayMinutes(d);
          expect(m).toBe(r.applied.minutes[i]);
          if (m <= minutes) return;
          // Over: the trim went as far as SPEC 7.4 allows: 3 moves, or only protected lifts and 2 set accessories left.
          const items = d.blocks.flatMap((b) => b.items);
          const accessories = d.blocks.filter((b) => b.items.every((it) => !isCompound(profileFor(it.exerciseId))));
          expect(items.length <= 3 || accessories.length === 0, `${goal} ${days}d ${minutes}min day ${i + 1}: ${m} min`).toBe(true);
          for (const b of accessories) expect(b.sets).toBeLessThanOrEqual(2);
          expect(r.applied.over).toBe(true);
        });
      }
    }
  });
  it('75+ is open ended: no trim, more moves', () => {
    const long = ok({ goals: ['muscle'], experience: '3y', days: 3, minutes: 75, gym: FULL });
    const short = ok({ goals: ['muscle'], experience: '3y', days: 3, minutes: 30, gym: FULL });
    expect(itemsOf(long).length).toBeGreaterThan(itemsOf(short).length);
  });
  it('never drops the first two compound lifts of a day: even 20 min keeps two big lifts', () => {
    for (const days of DAYS) {
      for (const d of ok({ goals: ['muscle'], experience: '3y', days, minutes: 20, gym: FULL }).days) {
        const compounds = d.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items)).filter((it) => isCompound(profileFor(it.id)));
        expect(compounds.length, `${days}d ${d.name}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
