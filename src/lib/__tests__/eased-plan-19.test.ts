// The plan reveal's last resort (SPEC 15): a shipped plan made around the joints to go easy on and the never list.
// Joints always win; a day keeps MIN_MOVES, and a never-list move it takes for that is named.
import { describe, expect, it, vi } from 'vitest';
import { generate } from '../../data/generator';
import { easyRule, profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { catalogLevelOf } from '../../data/catalogLevel';
import { easedPick } from '../../data/easedPlan';
import { definitionPlan, PLANS } from '../../data/plans';
import { equipmentPreset } from '../../db/gyms';
import { MIN_MOVES } from '../generatorRules';
import { easedLine, easedMoves } from '../gapWords';
import { EASED_NAME_MAX, easePlan, type DayFate, type Eased, type EasedMove } from '../intake/easePlan';
import type { IntakeAnswers } from '../intake/funnel';
import { DAYS, EXPERIENCE } from '../intake/options';
import { explainPick, pickPlan } from '../intake/planPick';
import { generatorInputOf } from '../intake/yourPlan';
import { workoutIdOf } from '../swap';
import { idsOf, JOINTS, movesOf, revealOf, ROOMS } from './revealKit';
vi.setConfig({ testTimeout: 120_000 });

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
    // Every choice of the legs is on the never list; Day 3 holds four moves, so it can do without one.
    const never = ['squat', 'lunge', 'hinge', 'glutes'].flatMap((p) => SWAP_DATA.patterns[p as 'squat'].candidates.map(workoutIdOf));
    const got = easedPick({ ...sore, never })!;
    expect(got.eased.moves).toContainEqual({ name: 'Bodyweight Walking Lunge', why: 'easy', days: [{ day: 2 }, { day: 3 }] });
    const words = explainPick(got.plan, { ...sore, never }, 0, 0, undefined, got.eased);
    expect(words.summary).toContain('1 move left out: you asked to go easy on your knees.');
    expect(words.reason).toMatch(/Nothing here stands in for .*Bodyweight Walking Lunge/);
  });
  it('the never list is kept to as in a built plan: the move goes, with its own reason, and nothing claims it is not built in', () => {
    const a: IntakeAnswers = { ...sore, never: ['Pushups'] };
    expect(generate({ ...generatorInputOf({ ...a, days: 3 }) })).toMatchObject({ ok: true, applied: { never: 1 } });
    const got = easedPick(a)!;
    expect(idsOf(got.plan)).not.toContain('Pushups');
    expect(idsOf(got.plan)).not.toContain('Bodyweight_Walking_Lunge');
    expect(got.eased.moves).toMatchObject([{ name: 'Pushups', why: 'never', days: [{ day: 1, to: 'Incline Push-Up' }, { day: 2, to: 'Incline Push-Up' }] }, { why: 'easy' }]);
    const words = explainPick(got.plan, a, 0, 0, undefined, got.eased);
    expect(words.summary).toContain('1 move changed: you asked to go easy on your knees. 1 move changed: you asked never to see it.');
    expect(words.warning).not.toContain('avoid');
    // A shipped plan as it is still says so: nothing in it was changed.
    expect(explainPick(PLANS.find((p) => p.id === 'no-equipment-3-day')!, a).warning).toContain('to avoid');
  });
  it('all its moves on the never list: a day takes back what it needs to be a day, each named with its days', () => {
    const all = idsOf(PLANS.find((p) => p.id === 'no-equipment-3-day')!);
    const got = easedPick({ ...sore, never: all })!;
    const words = explainPick(got.plan, { ...sore, never: all }, 0, 0, undefined, got.eased);
    expect(words.summary).toMatch(/You asked never to see Bodyweight Squat; it stays on Day 1 because nothing else fits there\./);
    expect(words.summary).toMatch(/You asked never to see Pushups; they stay on Days 1 and 2 because nothing else fits there\./);
    expect(words.warning).not.toContain('avoid');
  });
  it('the joints in any order are the same plan, and a never exercise it does not hold changes nothing', () => {
    expect(easedPick({ ...sore, easyOn: ['wrists', 'knees'] })!.plan).toEqual(easedPick({ ...sore, easyOn: ['knees', 'wrists'] })!.plan);
    expect(easedPick({ ...sore, never: ['leg-press'] })!.plan.id).toBe(easedPick(sore)!.plan.id);
  });
  it('a stand-in is never a step up: no handstand for a push up, even after years of training', () => {
    const a: IntakeAnswers = { ...sore, experience: '3y', never: ['Pushups', 'Incline_Push-Up'] };
    expect(idsOf(easedPick(a)!.plan)).not.toContain('Handstand_Push-Ups');
    expect(catalogLevelOf('elbow-plank'), 'a plan exercise through the catalog').toBe(0);
    // The next choice is tried: with the plain squat never wanted too, nothing harder comes in for any move.
    const base = PLANS.find((p) => p.id === 'no-equipment-3-day')!;
    const before = Math.max(...idsOf(base).map((id) => catalogLevelOf(id)!));
    for (const joint of JOINTS) for (const never of [[], ...idsOf(base).map((x) => [x]), idsOf(base)]) expect(Math.max(...idsOf(easedPick({ ...a, easyOn: [joint], never })!.plan).map((id) => catalogLevelOf(id)!)), `${joint} ${never}`).toBeLessThanOrEqual(before);
  });
  it('the next choice is tried when the first is harder', () => {
    const base = PLANS.find((p) => p.id === 'no-equipment-3-day')!;
    const forPushUps = (level: (id: string) => number | undefined) => easePlan(base, { data: SWAP_DATA, gym: equipmentPreset('full', 'lb'), easyOn: ['knees'], never: ['Pushups'], skilled: true, level, profile: profileFor, name: (id) => id, eachSide: () => false })!.eased.moves.find((m) => m.name === 'Pushups')!.days[0]!.to;
    const first = forPushUps(() => 0)!;
    const next = forPushUps((id) => (id === first ? 1 : 0));
    expect(first).toBeTruthy();
    expect(next).toBeTruthy();
    expect(next).not.toBe(first);
  });
  it('a name is short: two joints by name when they fit, else how many', () => {
    const name = (easyOn: IntakeAnswers['easyOn']) => easedPick({ ...sore, easyOn })!.plan.name;
    expect(name(['knees', 'hips'])).toBe('No Equipment 3 Day, easy on knees and hips');
    expect(name(['knees', 'hips', 'neck'])).toBe('No Equipment 3 Day, easy on 3 joints');
    for (const base of PLANS)
      for (const a of JOINTS) for (const easyOn of [[a], ...JOINTS.filter((b) => b !== a).map((b) => [a, b]), [...JOINTS]]) {
        const made = easePlan(base, { data: SWAP_DATA, gym: equipmentPreset('full', 'lb'), easyOn, skilled: true, level: catalogLevelOf, profile: profileFor, name: (id) => id, eachSide: () => false });
        if (made) expect(`${made.raw.name as string} 2`.length, made.raw.name as string).toBeLessThanOrEqual(EASED_NAME_MAX);
      }
  });
  it('every shipped plan with nothing ruled out reads back the same', () => {
    for (const base of PLANS) {
      const { raw } = easePlan(base, { data: SWAP_DATA, gym: equipmentPreset('full', 'lb'), easyOn: [], skilled: true, level: catalogLevelOf, profile: profileFor, name: (id) => id, eachSide: () => false })!;
      expect(definitionPlan(raw)!.days, base.id).toEqual(base.days);
    }
  });
});

describe('what happened to each move, said once and by day', () => {
  const say = (moves: Eased['moves'], joints = ['knees']) => [easedLine({ moves, joints }), easedMoves({ moves, joints })];
  const plank = (...days: DayFate[]): EasedMove => ({ name: 'Elbow Plank', why: 'never', days });
  it.each<[string, EasedMove[], string, string]>([
    ['replaced everywhere', [plank({ day: 1, to: 'Dead Bug' }, { day: 2, to: 'Dead Bug' })], '1 move changed: you asked never to see it.', 'Elbow Plank is now Dead Bug.'],
    ['replaced by two moves', [plank({ day: 1, to: 'Dead Bug' }, { day: 2, to: 'Crunch' })], '1 move changed: you asked never to see it.', 'Elbow Plank is now Dead Bug on Day 1 and Crunch on Day 2.'],
    ['left out everywhere', [plank({ day: 1 }, { day: 2 })], '1 move left out: you asked never to see it.', 'Nothing here stands in for Elbow Plank.'],
    ['stays everywhere', [plank({ day: 1, stays: true }, { day: 2, stays: true })], 'You asked never to see Elbow Plank; it stays on Days 1 and 2 because nothing else fits there.', ''],
    ['stays on one day, left out on another', [plank({ day: 1 }, { day: 2, stays: true })], 'You asked never to see Elbow Plank: left out on Day 1, stays on Day 2 because nothing else fits there.', ''],
    ['stays on one, replaced on another', [plank({ day: 1, to: 'Dead Bug' }, { day: 2, stays: true })], 'You asked never to see Elbow Plank: replaced by Dead Bug on Day 1, stays on Day 2 because nothing else fits there.', ''],
    ['all three', [plank({ day: 1, to: 'Dead Bug' }, { day: 2, stays: true }, { day: 3 })], 'You asked never to see Elbow Plank: replaced by Dead Bug on Day 1, stays on Day 2 because nothing else fits there, left out on Day 3.', ''],
    ['a joint, replaced on one and left out on another', [{ name: 'Bodyweight Walking Lunge', why: 'easy', days: [{ day: 1, to: 'Bodyweight Squat' }, { day: 3 }] }], 'To go easy on your knees, Bodyweight Walking Lunge: replaced by Bodyweight Squat on Day 1, left out on Day 3.', ''],
    ['two moves with different fates', [{ name: 'Bodyweight Walking Lunge', why: 'easy', days: [{ day: 3 }] }, { name: 'Pushups', why: 'never', days: [{ day: 1, stays: true }, { day: 2, to: 'Incline Push-Up' }] }], '1 move left out: you asked to go easy on your knees. You asked never to see Pushups: stay on Day 1 because nothing else fits there, replaced by Incline Push-Up on Day 2.', 'Nothing here stands in for Bodyweight Walking Lunge.'],
  ])('%s', (_, moves, line, which) => expect(say(moves)).toEqual([line, which]));
});

describe('a plan made around their answers is still a whole plan', () => {
  const moves = [...new Set(idsOf(PLANS.find((p) => p.id === 'no-equipment-3-day')!))];
  const NEVERS = [[], ...moves.map((m) => [m]), ...moves.flatMap((m, i) => moves.slice(i + 1).map((x) => [m, x])), moves];
  const same = SWAP_DATA.sameAs;
  it.each(DAYS)('%s days: every room, each joint and all six, never none, one, two or all of its moves', (days) => {
    let eased = 0;
    for (const room of ROOMS)
      for (const easyOn of [...JOINTS.map((j) => [j]), [...JOINTS]])
        for (const never of NEVERS) {
          const a: IntakeAnswers = { ...room, experience: '1_2y', days, minutes: 45, goals: ['muscle'], easyOn, never };
          const got = revealOf(a);
          const at = `${room.place} [${room.equipment}] ${easyOn} never ${never}`;
          expect(got, at).toBeTruthy();
          const rule = easyRule(easyOn)!;
          expect(movesOf(got!.plan, a, rule).filter(rule), at).toEqual([]);
          if (!('eased' in got!)) continue;
          eased++;
          const said = explainPick(got.plan, a, 0, 0, undefined, got.eased).summary!;
          got.plan.days.forEach((day, i) => {
            const items = day.blocks.flatMap((b) => b.items);
            expect(movesOf({ ...got.plan, days: [day] }, a, rule).length, `${at} day ${i + 1}`).toBeGreaterThanOrEqual(MIN_MOVES);
            for (const it of items.filter((x) => never.some((n) => same(n) === same(x.exerciseId)))) expect(said, `${at}: ${it.name} on day ${i + 1}`).toMatch(new RegExp(`${it.name}[^.]* stays? on Days? [^:.,b]*${i + 1}`));
          });
          // What is said to be gone is gone.
          const gone = / stands in for ([^.]*)\./.exec(explainPick(got.plan, a, 0, 0, undefined, got.eased).reason)?.[1] ?? '';
          const names = got.plan.days.flatMap((day) => day.blocks.flatMap((b) => b.items.map((x) => x.name)));
          for (const name of gone.split(/, | and /).filter(Boolean)) expect(names, `${at}: ${name}`).not.toContain(name);
        }
    if (days >= 4) expect(eased).toBeGreaterThan(100);
  });
});
