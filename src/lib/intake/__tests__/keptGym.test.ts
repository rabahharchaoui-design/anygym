import { expect, it } from 'vitest';
import { makeGym } from '../../../db/gyms';
import type { Gym } from '../../../db/types';
import { SWAP_DATA } from '../../../data/patterns';
import { PLANS } from '../../../data/plans';
import { generate } from '../../../data/generator';
import { funnelReducer, parseDraft, serializeDraft, visibleScreens, type FunnelState, type IntakeAnswers } from '../funnel';
import { keepGymIn, releaseGym, saidPlace, withKeptGym } from '../keptGym';
import { gymKitOf } from '../planFit';
import { pickPlan } from '../planPick';
import { generatorInputOf, yourPlanWords } from '../yourPlan';
import { requiresOf, supports } from '../../swap';

// Issue 21: a gym from a backup is the place; the questions never ask about it and the plan is built for it.

const dumbbells = { min: 5, max: 40, step: 5 };
const home: Gym = { ...makeGym({ name: 'Garage', type: 'home', unit: 'kg', isActive: true }, 5), equipment: ['dumbbells'], dumbbellRange: dumbbells };
const asked: IntakeAnswers = { goal: 'fat_loss', goals: ['fat_loss'], experience: '3y', days: 3, minutes: 60, place: 'full', equipment: ['treadmill', 'barbell_rack'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'female' } };

it('the gym answers place, kit, dumbbells and kg or lb, over anything answered before; the rest stays', () => {
  expect(withKeptGym(asked, home)).toEqual({ ...asked, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'], dumbbellRange: dumbbells, units: { ...asked.units, weight: 'kg' }, gymKept: true });
});

it('place and equipment are never shown, going on or back, and a draft keeps it that way', () => {
  let s: FunnelState = keepGymIn({ step: 'minutes', answers: asked }, home);
  expect(visibleScreens(s.answers)).not.toEqual(expect.arrayContaining(['place']));
  expect(visibleScreens(s.answers)).not.toEqual(expect.arrayContaining(['equipment']));
  s = funnelReducer(s, { type: 'next' });
  expect(s.step).toBe('style');
  expect(funnelReducer(s, { type: 'back' }).step).toBe('minutes');
  expect(parseDraft(serializeDraft(s))).toEqual(s);
  // Restored while one of them was open: on to the next question.
  for (const step of ['place', 'equipment', 'noPlan'] as const) expect(keepGymIn({ step, answers: asked }, home).step).toBe('style');
});

it('a gym that goes again takes its answers with it', () => {
  const s = releaseGym(keepGymIn({ step: 'goal', answers: asked }, home));
  expect(visibleScreens(s.answers)).toContain('place');
  expect(s.answers).toEqual({ goal: 'fat_loss', goals: ['fat_loss'], experience: '3y', days: 3, minutes: 60, units: { ...asked.units, weight: 'kg' } });
});

it('dumbbells with no weights said are not given a preset, as the workout will not have them', () => {
  const gym: Gym = { ...makeGym({ name: 'My Gym', type: 'full', unit: 'lb' }, 5), dumbbellRange: null };
  expect(gymKitOf(withKeptGym(asked, gym)).dumbbellRange).toBeNull();
  expect(gymKitOf({ ...asked, equipment: ['dumbbells'] }).dumbbellRange).not.toBeNull();
});

it('it is called a full gym only with everything a full gym has', () => {
  const full: Gym = { ...makeGym({ name: 'My Gym', type: 'full', unit: 'lb' }, 5), place: 'full' };
  expect(saidPlace(withKeptGym(asked, full))).toBe('full');
  expect(saidPlace(withKeptGym(asked, { ...full, equipment: ['dumbbells'] }))).toBeUndefined();
  expect(saidPlace(asked)).toBe('full');
});

it.each(['new', 'months', '1_2y', '3y', 'break'] as const)('%s: every plan the reveal can show runs at the dumbbell gym, with no treadmill', (experience) => {
  for (const goal of ['fat_loss', 'muscle', 'strength', 'athletic', 'health'] as const) {
    for (const days of [2, 3, 4, 5] as const) {
      for (const gym of [home, { ...home, type: 'full' as const, place: 'full' as const }]) {
        const a = withKeptGym({ ...asked, goal, goals: [goal], experience, days }, gym);
        const kit = gymKitOf(a);
        const pick = pickPlan(PLANS, SWAP_DATA, a);
        if (pick.kind === 'plan') {
          expect(pick.fit.noFit).toEqual([]);
          for (const plan of [pick.plan, ...pick.others]) for (const d of plan.days) if (d.finisher) expect(supports(d.finisher.requires!, kit), plan.id).toBe(true);
        }
        const built = generate(generatorInputOf(a));
        if (!built.ok) continue;
        expect(built.plan.gymType).toBe(gym.type);
        const words = yourPlanWords(built.applied, a, days);
        expect(words.reason).not.toMatch(/treadmill|full gym/i);
        for (const d of built.plan.days) {
          if (d.finisher) expect(d.finisher.requires).toEqual([]);
          for (const b of d.blocks) for (const it of b.type === 'single' ? [b] : b.items) {
            const needs = requiresOf(SWAP_DATA, it.id!);
            expect(needs && supports(needs, kit), it.id).toBe(true);
          }
        }
      }
    }
  }
});
