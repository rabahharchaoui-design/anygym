import { expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { SWAP_DATA } from '../../data/patterns';
import { definitionPlan, PLANS } from '../../data/plans';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { explainPick, pickPlan } from '../intake/planPick';
import { generatorInputOf } from '../intake/yourPlan';

// audit-audit-theme-intake-and-onboarding-20261201.md finding 1; SPEC 14 and 15:
// a plan offered as a personal match must honor the person's cardio answer.
it.fails('does not offer cardio finishers as a matched plan when the person chooses None', () => {
  const answers: IntakeAnswers = {
    goal: 'muscle', experience: '3y', days: 5, minutes: 75,
    place: 'full', equipment: presetEquipment('full'), cardio: 'none',
  };
  const pick = pickPlan(PLANS, SWAP_DATA, answers);
  expect(pick.kind).toBe('plan');
  if (pick.kind !== 'plan') throw new Error('Expected a fitting curated plan');
  expect(pick.plan.id).toBe('five-day-split');
  // Follow the reveal's selection: generate only when the curated plan is not a true match.
  const exact = explainPick(pick.plan, answers, pick.fit.swapped, pick.fit.noFit.length).check;
  const generated = exact ? null : generate(generatorInputOf(answers));
  if (generated && !generated.ok) throw new Error(generated.reason);
  const offered = generated?.ok ? definitionPlan(generated.plan) : pick.plan;
  expect(offered).toBeDefined();
  expect(offered!.days.flatMap((day) => day.finisher ? [day.finisher.name] : [])).toEqual([]);
});
