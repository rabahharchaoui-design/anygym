// Issue 19: "go easy on knees" also leaves out loaded squats (SPEC 15: box squats or leg press over deep
// lunges) and the leg extension, wherever the app suggests a move: a new plan, Up next, Replace, Quick (the
// automatic swaps and the coach's variation: easy-auto-swaps). Leg presses and deadlifts stay.
import { describe, expect, it, vi } from 'vitest';
import { generate } from '../../data/generator';
import { easyRule, profileFor, upNextPool } from '../../data/order';
import { CATALOG_NAMES } from '../../data/importMatch';
import { SWAP_DATA } from '../../data/patterns';
import { QUICK_DEPS } from '../../data/quick';
import { easedPick } from '../../data/easedPlan';
import { definitionPlan, PLANS, registerSavedPlan } from '../../data/plans';
import { equipmentPreset } from '../../db/gyms';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import type { GeneratorInput } from '../generator';
import { DAYS, EASY_ON, EXPERIENCE, PLACES } from '../intake/options';
import { adaptDay } from '../adaptDay';
import { gymKitOf } from '../intake/planFit';
import { easePlan } from '../intake/easePlan';
import { explainPick, fittingPlans, pickPlan } from '../intake/planPick';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { generatorInputOf } from '../intake/yourPlan';
import { dayWorkout } from '../planWorkout';
import { easyOnAvoids, upNextIdeas } from '../order';
import type { GymKit } from '../picker';
import { planConcept, QUICK_MINUTES } from '../quick';
import { builderPool } from '../quickBuilder';
import { buildTarget } from '../quickTargets';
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
  it.each(['barbell-back-squat', 'front-squat', 'Smith_Machine_Squat', 'Dumbbell_Squat', 'kettlebell-goblet-squat', 'Barbell_Lunge', 'Dumbbell_Step_Ups', 'Split_Squats', 'leg-extension', 'machine-seated-leg-extension', 'Leg_Extensions', 'Single-Leg_Leg_Extension', 'Hack_Squat'])('%s is out', (id) => expect(avoids(id)).toBe(true));
  it.each(['leg-press', 'machine-leg-press', 'Bodyweight_Squat', 'deadlift', 'Sumo_Deadlift', 'romanian-deadlift', 'hip-thrust', 'machine-lying-leg-curl'])('%s stays', (id) => expect(avoids(id)).toBe(false));

  it('no squat, lunge, step up or leg extension by name slips past the rule, with a movement pattern or without one', () => {
    const named = [...CATALOG_NAMES, ...Object.keys(SWAP_DATA.planExercises).map((id) => ({ id, name: id }))].filter((c) => /squat|lunge|step.?up|leg.extension/i.test(`${c.id} ${c.name}`));
    expect(named.length).toBeGreaterThan(20);
    expect([...new Set(named.map((c) => c.id))].filter((id) => !avoids(id))).toEqual(['Bodyweight_Squat']);
  });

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

/** Told apart by the data's own pattern and gear, not by the rule under test. */
const strains = (id: string) => {
  const p = patternOf(SWAP_DATA, id);
  return p === 'lunge' || p === 'quads isolation' || (p === 'squat' && !!requiresOf(SWAP_DATA, id)?.length && !requiresOf(SWAP_DATA, id)!.some((g) => g.includes('leg_press')));
};

describe('the same rule on every surface', () => {
  it('Up next: a leg press where the gym has one, never a leg extension or a loaded squat, first or after leg work', () => {
    for (const [g, gym] of Object.entries(GYMS))
      for (const done of [[], ['Barbell_Bench_Press_-_Medium_Grip', 'barbell-bent-over-row', 'leg-press'], ['Barbell_Bench_Press_-_Medium_Grip']]) {
        const ids = upNextIdeas(done.map((id) => profileFor(id)), upNextPool(gym), { sameAs: SWAP_DATA.sameAs, easyOn: ['knees'] }, 60).map((i) => i.profile.id);
        expect(ids.filter(strains), g).toEqual([]);
        if (gym.equipment.includes('leg_press') && !done.includes('leg-press')) expect(ids, g).toContain('leg-press');
      }
  });

  it('Quick: every row and the swipe builder, at every gym; the leg press is offered where there is one', () => {
    for (const [g, gym] of Object.entries(GYMS)) {
      const base: GeneratorInput = { goals: ['muscle'], experience: '1_2y', gym, easyOn: ['knees'] };
      const pool = builderPool({ base, minutes: 45, recent: [] }, QUICK_DEPS).cards.map((c) => c.item.id);
      const shown: string[] = [...pool];
      for (const minutes of QUICK_MINUTES)
        for (const t of ['legs', 'full'] as const) {
          const b = buildTarget({ id: t, builds: t }, { base, minutes, recent: [] }, QUICK_DEPS);
          if (b.ok) shown.push(...b.concept.items.map((it) => it.id));
        }
      expect(shown.filter(strains), g).toEqual([]);
      if (gym.equipment.includes('leg_press')) {
        expect(pool, g).toContain('leg-press');
        expect(shown.slice(pool.length), g).toContain('leg-press');
      }
    }
  });

  it('"Your plan, short" keeps every leg press and bodyweight squat the plan gives sore knees', () => {
    const made = generate({ goals: ['muscle'], experience: '1_2y', days: 3, minutes: 45, gym: GYMS.full!, easyOn: ['knees'] });
    if (!made.ok) throw new Error(made.reason);
    const plan = registerSavedPlan(made.plan)!;
    let kept = 0;
    plan.days.forEach((day, dayIndex) => {
      const knee = day.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)).filter((id) => patternOf(SWAP_DATA, id) === 'squat');
      const card = planConcept({ plan, dayIndex, weekIndex: 0, minutes: 60, gym: GYMS.full!, experience: '1_2y', easyOn: ['knees'] }, QUICK_DEPS)!;
      expect(card.items.map((it) => it.id), `day ${dayIndex}`).toEqual(expect.arrayContaining(knee));
      kept += knee.filter((id) => id === 'leg-press').length;
    });
    expect(kept).toBeGreaterThan(0);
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
  it('a leg extension row offers the leg press, never another leg extension; with no leg press, never a loaded squat', () => {
    expect(idsOf('leg-extension', GYMS.full!)).toContain('Single-Leg_Leg_Extension');
    expect(idsOf('leg-extension', GYMS.full!, ['knees'])).toContain('leg-press');
    for (const g of Object.keys(GYMS))
      for (const id of ['leg-extension', 'machine-seated-leg-extension', 'barbell-back-squat', 'leg-press', 'Dumbbell_Lunges']) expect(idsOf(id, GYMS[g]!, ['knees']).filter(strains), `${g} ${id}`).toEqual([]);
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

const rule = easyRule(['knees'])!;
/** What each day of a shipped plan really is at this person's gym. */
const movesOf = (plan: (typeof PLANS)[number], a: IntakeAnswers, r = rule) =>
  plan.days.flatMap((_, i) => {
    const s = adaptDay(SWAP_DATA, dayWorkout(plan, i), gymKitOf(a), {}, r);
    return s.exerciseIds.filter((id) => !s.swaps.some((x) => x.noFit && x.current === id));
  });

describe('the plan reveal offers no shipped plan that breaks the rule', () => {
  const people = PLACES.flatMap(({ id: place }) => EXPERIENCE.map(({ id: experience }): IntakeAnswers => ({ place, experience, days: 3, minutes: 45, goals: ['muscle'], easyOn: ['knees'] })));
  it('every offered plan, at every place and level, holds no loaded squat, lunge or leg extension', () => {
    for (const a of people) for (const { plan } of fittingPlans(PLANS, SWAP_DATA, a, rule)) expect(movesOf(plan, a).filter(avoids), `${a.place} ${a.experience} ${plan.id}`).toEqual([]);
  });
  it('at a full gym with sore knees no shipped plan is left', () => expect(pickPlan(PLANS, SWAP_DATA, { place: 'full', experience: '1_2y', easyOn: ['knees'] }, rule).kind).toBe('none'));
  it('nothing on the list: the same plans as ever', () => {
    const a: IntakeAnswers = { place: 'full', experience: '1_2y', days: 5, goals: ['muscle'] };
    expect(fittingPlans(PLANS, SWAP_DATA, a, easyRule(['none'])).map((x) => x.plan.id)).toContain('five-day-split');
  });
});

/** What the reveal gives: a shipped plan that fits as it is or one built, else a shipped one made around the joints. */
const revealOf = (a: IntakeAnswers) => {
  const built = generate(generatorInputOf(a));
  const pick = pickPlan(PLANS, SWAP_DATA, a, easyRule(a.easyOn));
  if (pick.kind === 'plan' && explainPick(pick.plan, a, pick.fit.swapped, pick.fit.noFit.length).check) return { how: 'shipped', plan: pick.plan };
  if (built.ok) return { how: 'built', plan: definitionPlan(built.plan)! };
  if (pick.kind === 'plan') return { how: 'shipped', plan: pick.plan };
  const eased = easedPick(a);
  return eased && { how: 'eased', ...eased };
};
const JOINTS = EASY_ON.map((e) => e.id).filter((j) => j !== 'none');
/** Every place as its own kit and as an empty room, and home rooms with one kind of gear. */
const ROOMS: Array<Pick<IntakeAnswers, 'place' | 'equipment'>> = [
  ...PLACES.flatMap(({ id: place }) => [{ place, equipment: presetEquipment(place) }, { place, equipment: [] }]),
  ...EQUIPMENT_IDS.map((id) => ({ place: 'home' as const, equipment: [id] })),
];

const idsOf = (plan: (typeof PLANS)[number]) => plan.days.flatMap((d) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)));

describe('the plan reveal is never empty because of Go easy on', () => {
  it.each(DAYS)('%s days: every room, level and joint has a plan where there was one, with no ruled out move, and says its own days', (days) => {
    const hows = new Set<string>();
    for (const room of ROOMS)
      for (const { id: experience } of EXPERIENCE)
        for (const easyOn of [...JOINTS.map((j) => [j]), [...JOINTS]]) {
          const a: IntakeAnswers = { ...room, experience, days, minutes: 45, goals: ['muscle'], easyOn };
          const at = `${room.place} [${room.equipment!.length > 3 ? 'its kit' : room.equipment}] ${experience} ${days} days ${easyOn}`;
          const plain = { ...a, easyOn: [] };
          if (pickPlan(PLANS, SWAP_DATA, plain).kind === 'none' && !generate(generatorInputOf(plain)).ok) continue;
          const got = revealOf(a);
          expect(got, `${at}: no plan`).toBeTruthy();
          hows.add(got!.how);
          const rule = easyRule(easyOn)!;
          expect(movesOf(got!.plan, a, rule).filter(rule), at).toEqual([]);
          expect(got!.plan.days.every((d) => d.blocks.length > 0), at).toBe(true);
          if (got!.how === 'built') expect(got!.plan.days.length, at).toBe(days);
          else if (got!.plan.daysPerWeek !== days) expect(explainPick(got!.plan, a).warning, at).toContain(`${got!.plan.daysPerWeek} days`);
          if ('eased' in got!) {
            // A new plan of its own, that holds no ruled out move even before the gym is looked at.
            expect(got.plan.id).toMatch(/^mine-/);
            expect(got.plan.days.flatMap((d) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId))).filter(rule), at).toEqual([]);
          }
        }
    if (days >= 4) expect([...hows]).toContain('eased');
  });

  const sore: IntakeAnswers = { place: 'home', equipment: [], experience: '1_2y', days: 5, minutes: 45, goals: ['muscle'], easyOn: ['knees'] };
  it('no gear, 5 days, sore knees: No Equipment 3 Day with the lunge changed, and the words say so', () => {
    const before = JSON.stringify(PLANS);
    const got = easedPick(sore)!;
    const base = PLANS.find((p) => p.id === 'no-equipment-3-day')!;
    expect(got.plan.name).toBe('No Equipment 3 Day, easy on knees');
    expect(got.plan.days.map((d) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)))).toEqual(base.days.map((d) => d.blocks.flatMap((b) => b.items.map((i) => (i.exerciseId === 'Bodyweight_Walking_Lunge' ? 'Bodyweight_Squat' : i.exerciseId)))));
    const words = explainPick(got.plan, sore, 0, 0, undefined, got.eased);
    expect(words.summary).toMatch(/^Closest: 3 days, about \d+ min\. 1 move changed: you asked to go easy on your knees\.$/);
    expect(words.reason).toContain('Bodyweight Walking Lunge is now Bodyweight Squat.');
    expect(words.warning).toContain('3 days a week. You asked for 5 days.');
    expect(words.warning).not.toContain('Knees');
    expect(JSON.stringify(PLANS), 'the shipped plans are untouched').toBe(before);
    expect(easedPick(sore)!.plan.id, 'the same answers, the same plan').toBe(got.plan.id);
    expect(easedPick({ ...sore, easyOn: ['none'] })).toBeNull();
  });
  it('a move with no stand in is left out, and said', () => {
    // The squat that would stand in for the lunge is on the never list; so is every other choice.
    const never = [...LEGS].flatMap((p) => SWAP_DATA.patterns[p].candidates.map(workoutIdOf));
    const got = easedPick({ ...sore, never })!;
    expect(got.eased.changed).toEqual([]);
    expect(got.eased.left).toContainEqual({ name: 'Bodyweight Walking Lunge', why: 'easy' });
    const words = explainPick(got.plan, { ...sore, never }, 0, 0, undefined, got.eased);
    expect(words.summary).toContain('1 move left out: you asked to go easy on your knees. 2 moves left out: you asked never to see them.');
    expect(words.reason).toMatch(/Nothing here stands in for .*Bodyweight Walking Lunge/);
  });
  it('the never list is kept to as in a built plan: the move goes, with its own reason, and nothing claims it is not built in', () => {
    const a: IntakeAnswers = { ...sore, never: ['Pushups'] };
    expect(generate({ ...generatorInputOf({ ...a, days: 3 }) })).toMatchObject({ ok: true, applied: { never: 1 } });
    const got = easedPick(a)!;
    expect(idsOf(got.plan)).not.toContain('Pushups');
    expect(idsOf(got.plan)).not.toContain('Bodyweight_Walking_Lunge');
    expect(got.plan.name).toBe('No Equipment 3 Day, easy on knees, Incline Push-Up for Pushups');
    const words = explainPick(got.plan, a, 0, 0, undefined, got.eased);
    expect(words.summary).toContain('1 move changed: you asked to go easy on your knees. 1 move changed: you asked never to see it.');
    expect(words.warning).not.toContain('avoid');
    // A shipped plan as it is still says so: nothing in it was changed.
    expect(explainPick(PLANS.find((p) => p.id === 'no-equipment-3-day')!, a).warning).toContain('to avoid');
  });
  it('a never list that would empty a day keeps to the joints, and says the list is not built in', () => {
    const never = Object.values(SWAP_DATA.patterns).flatMap((l) => l.candidates.map(workoutIdOf));
    const got = easedPick({ ...sore, never })!;
    expect(got.eased.never).toBeUndefined();
    expect(explainPick(got.plan, { ...sore, never }, 0, 0, undefined, got.eased).warning).toContain('xercises to avoid');
  });
  it('one name, one plan: the joints in any order are the same plan, other answers have another name', () => {
    expect(easedPick({ ...sore, easyOn: ['wrists', 'knees'] })!.plan).toEqual(easedPick({ ...sore, easyOn: ['knees', 'wrists'] })!.plan);
    // A never exercise this plan does not hold changes nothing: no second plan.
    expect(easedPick({ ...sore, never: ['leg-press'] })!.plan.id).toBe(easedPick(sore)!.plan.id);
    const byName = new Map<string, string>();
    const moves = [...new Set(PLANS.find((p) => p.id === 'no-equipment-3-day')!.days.flatMap((d) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId))))];
    for (const room of ROOMS)
      for (const easyOn of [['knees'], ['knees', 'hips'], ['knees', 'wrists'], ['knees', 'hips', 'wrists'], ['knees', 'hips', 'neck'], [...JOINTS]] as Array<NonNullable<IntakeAnswers['easyOn']>>)
        for (const never of [[], ...moves.map((m) => [m]), moves.slice(0, 2), moves.slice(0, 3)]) {
          const a: IntakeAnswers = { ...sore, ...room, easyOn, never };
          const got = generate(generatorInputOf(a)).ok ? null : easedPick(a);
          if (!got) continue;
          expect(byName.get(got.plan.name) ?? got.plan.id, `${got.plan.name} (${room.equipment})`).toBe(got.plan.id);
          byName.set(got.plan.name, got.plan.id);
        }
    expect(byName.size).toBeGreaterThan(20);
  });
  it('every shipped plan with nothing ruled out reads back the same', () => {
    for (const base of PLANS) {
      const { raw } = easePlan(base, { data: SWAP_DATA, gym: GYMS.full!, easyOn: [], skilled: true, profile: profileFor, name: (id) => id, eachSide: () => false })!;
      expect(definitionPlan(raw)!.days, base.id).toEqual(base.days);
    }
  });
});
