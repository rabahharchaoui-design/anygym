import { expect, it } from 'vitest';
import { funnelReducer, type FunnelState } from '../intake/funnel';
import { generatorInputOf } from '../intake/yourPlan';
import { generate } from '../../data/generator';

// SPEC 14–15; audit-audit-theme-intake-and-onboarding-20261130 finding 2.
it('keeps selected knees when skipping the remaining questions and applies it to the generated plan', () => {
  const state: FunnelState = { step: 'easyOn', answers: { goal: 'muscle', experience: '3y', days: 3, minutes: 45, place: 'full' } };
  const selected = funnelReducer(state, { type: 'set', screen: 'easyOn', value: ['knees'] });
  const result = funnelReducer(selected, { type: 'skipRest' });
  expect(result.step).toBe('reveal');
  expect(result.answers.easyOn).toEqual(['knees']);
  expect(result.answers.skipped ?? []).not.toContain('easyOn');
  const input = generatorInputOf(result.answers);
  expect(input.easyOn).toEqual(['knees']);
  const built = generate(input);
  expect(built.ok).toBe(true);
  if (built.ok) expect(built.applied.easyOn).toContain('knees');
});
