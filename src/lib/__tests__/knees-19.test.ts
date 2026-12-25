// Issue 19: "go easy on knees" also leaves out loaded squats (SPEC 15: box squats or leg press over deep
// lunges), wherever the app suggests a move: a new plan, Up next, Replace. Deadlifts bend the hips and stay.
import { describe, expect, it, vi } from 'vitest';
import { generate } from '../../data/generator';
import { profileFor } from '../../data/order';
import { CATALOG_NAMES } from '../../data/importMatch';
import { SWAP_DATA } from '../../data/patterns';
import { equipmentPreset } from '../../db/gyms';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import type { GeneratorInput } from '../generator';
import { DAYS, EXPERIENCE } from '../intake/options';
import { easyOnAvoids } from '../order';
import type { GymKit } from '../picker';
import { patternOf, requiresOf, workoutIdOf, type Pattern } from '../swap';
import { swapChoicesOf, type ChoiceReads } from '../../screens/workout/swapChoices';
vi.setConfig({ testTimeout: 30_000 });

const preset = (kind: 'full' | 'hotel'): GymKit => {
  const p = equipmentPreset(kind, 'lb');
  return { equipment: p.equipment, dumbbellRange: p.dumbbellRange };
};
const GYMS: Record<string, GymKit> = {
  full: preset('full'),
  hotel: preset('hotel'),
  everything: { equipment: [...EQUIPMENT_IDS] as EquipmentId[], dumbbellRange: { min: 5, max: 100, step: 5 } },
  rack: { equipment: ['barbell_rack', 'flat_bench'], dumbbellRange: null },
  dumbbells: { equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } },
  bands: { equipment: ['resistance_bands'], dumbbellRange: null },
  none: { equipment: [], dumbbellRange: null },
};
const LEGS: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'quads isolation', 'hamstrings isolation', 'glutes']);
const avoids = (id: string) => easyOnAvoids(['knees'], profileFor(id));

describe('go easy on knees', () => {
  it.each(['barbell-back-squat', 'front-squat', 'Smith_Machine_Squat', 'Dumbbell_Squat', 'kettlebell-goblet-squat', 'Barbell_Lunge', 'Dumbbell_Step_Ups', 'Split_Squats'])('%s is out', (id) => expect(avoids(id)).toBe(true));
  it.each(['leg-press', 'machine-leg-press', 'Bodyweight_Squat', 'deadlift', 'Sumo_Deadlift', 'romanian-deadlift', 'hip-thrust', 'machine-lying-leg-curl', 'leg-extension'])('%s stays', (id) => expect(avoids(id)).toBe(false));

  // Every id the data groups as a leg press (a squat pattern move done on the leg press), however it is spelled.
  const ids = [...new Set([...Object.keys(SWAP_DATA.planExercises), ...CATALOG_NAMES.map((c) => c.id), ...Object.values(SWAP_DATA.patterns).flatMap((l) => l.candidates.flatMap((c) => [c.id, workoutIdOf(c)]))])];
  const presses = ids.filter((id) => patternOf(SWAP_DATA, id) === 'squat' && requiresOf(SWAP_DATA, id)?.some((g) => g.includes('leg_press')));
  it('every leg press stays, by plan id and by catalog id', () => {
    expect(presses).toEqual(expect.arrayContaining(['leg-press', 'machine-leg-press', 'angled-machine-leg-press', 'Leg_Press', 'Narrow_Stance_Leg_Press']));
    // Nothing called a leg press is missed by the grouping (a calf raise on that machine is not one).
    expect(CATALOG_NAMES.filter((c) => /leg press/i.test(c.name) && !/calf/i.test(c.name)).map((c) => c.id).filter((id) => !presses.includes(id))).toEqual([]);
    expect(presses.filter(avoids)).toEqual([]);
  });

  it.each(Object.keys(GYMS))('%s: every plan builds, no lift it rules out, and every day with leg work keeps some', (g) => {
    for (const days of DAYS)
      for (const experience of EXPERIENCE.map((e) => e.id))
        for (const goal of ['muscle', 'strength'] as const) {
          const input: GeneratorInput = { goals: [goal], experience, days, minutes: 45, gym: GYMS[g]! };
          const before = generate(input);
          const eased = generate({ ...input, easyOn: ['knees'] });
          const at = `${days} days ${experience} ${goal}`;
          expect(eased.ok, at).toBe(before.ok);
          if (!before.ok || !eased.ok) continue;
          const ids = (i: number, plan: typeof eased.plan) => plan.days[i]!.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items)).map((x) => x.id);
          const legs = (xs: string[]) => xs.filter((id) => LEGS.has(profileFor(id).pattern!));
          eased.plan.days.forEach((d, i) => {
            expect(ids(i, eased.plan).filter(avoids), `${at} ${d.name}`).toEqual([]);
            if (legs(ids(i, before.plan)).length) expect(legs(ids(i, eased.plan)).length, `${at} ${d.name}: no leg work`).toBeGreaterThan(0);
          });
        }
  });
});

describe('Replace follows Go easy on', () => {
  const choices = (id: string, kit: GymKit, easyOn?: string[]) => {
    const reads: ChoiceReads = { swaps: undefined, exerciseIds: [id], kit, workout: 'w', easyOn, alwaysOf: () => undefined, entryOf: () => undefined, slotEntryOf: () => undefined, nameOf: (x) => x, loadTypeOf: () => undefined, rxOf: undefined };
    return swapChoicesOf(id, reads);
  };
  const idsOf = (id: string, kit: GymKit, easyOn?: string[]) => choices(id, kit, easyOn).choices.map((c) => c.id);

  it('a back squat row offers leg press, never another loaded squat', () => {
    expect(idsOf('barbell-back-squat', GYMS.full!)).toContain('front-squat');
    const eased = idsOf('barbell-back-squat', GYMS.full!, ['knees']);
    expect(eased).toContain('leg-press');
    expect(eased.filter(avoids)).toEqual([]);
  });
  it('a lunge row, whose own movement is all ruled out, offers the closest movement and says so', () => {
    const eased = choices('Dumbbell_Lunges', GYMS.full!, ['knees']).choices;
    expect(eased.map((c) => c.id)).toContain('leg-press');
    expect(eased.filter((c) => avoids(c.id))).toEqual([]);
    for (const c of eased) expect(c).toMatchObject({ close: true, reason: 'Going easy on your knees' });
  });
  it('nothing easy left at all: no choices, and the words say it is the list, not the gym', () => {
    const eased = choices('Dumbbell_Bicep_Curl', { equipment: ['barbell_rack'], dumbbellRange: null }, ['wrists']);
    expect(eased).toMatchObject({ choices: [], easing: 'Going easy on your wrists' });
  });
  it('nothing on the list, or None: the choices are exactly as before', () => {
    for (const id of Object.values(SWAP_DATA.patterns).flatMap((l) => l.candidates.map((c) => c.planId ?? c.id))) expect(choices(id, GYMS.full!, ['none'])).toEqual(choices(id, GYMS.full!));
  });
});
