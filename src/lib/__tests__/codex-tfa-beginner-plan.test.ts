import { expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { SWAP_DATA } from '../../data/patterns';
import { definitionPlan, PLANS } from '../../data/plans';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { explainPick, pickPlan } from '../intake/planPick';
import { generatorInputOf } from '../intake/yourPlan';

// audit-audit-theme-intake-and-onboarding-20261203.md finding 1; SPEC 7.3 and 14:
// a brand-new lifter's proposed plan prescribes 2 to 3 working sets per exercise.
it.fails('proposes beginner working-set counts for a new lifter at a full gym', () => {
  const answers: IntakeAnswers = { goal: 'muscle', experience: 'new', days: 5, minutes: 75,
    place: 'full', equipment: presetEquipment('full'), focus: ['balance'], style: 'mix', cardio: 'little' };
  const pick = pickPlan(PLANS, SWAP_DATA, answers);
  if (pick.kind !== 'plan') throw new Error('Expected a fitting curated plan');
  const exact = explainPick(pick.plan, answers, pick.fit.swapped, pick.fit.noFit.length).check;
  const generated = exact ? null : generate(generatorInputOf(answers));
  if (generated && !generated.ok) throw new Error(generated.reason);
  const proposed = generated?.ok ? definitionPlan(generated.plan) : pick.plan;
  expect(proposed).toBeDefined();
  const workingSets = proposed!.days.flatMap((day) => day.blocks
    .filter((block) => !block.warmup && block.items.some((item) => item.reps !== undefined))
    .map((block) => block.sets));
  expect(workingSets.length).toBeGreaterThan(0);
  expect(workingSets.every((sets) => sets !== undefined && sets >= 2 && sets <= 3),
    `new lifter working sets: ${workingSets.join(', ')}`).toBe(true);
});
