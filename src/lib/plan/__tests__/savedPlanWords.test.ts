import { describe, expect, it } from 'vitest';
import { generate } from '../../../data/generator';
import { definitionPlan } from '../../../data/plans';
import { equipmentPreset } from '../../../db/gyms';
import { madeWords, savedPlanDetail } from '../savedPlanWords';
import type { ExperienceId } from '../../intake/options';

// Decision 8, round 2 (tester, Dec 24): saved generated plans that differ only by minutes or experience
// must be tellable apart on the Plan tab, from what the app knows for sure.
const NOW = new Date(2026, 11, 24, 21, 0).getTime();

describe('madeWords', () => {
  it('says the day a plan was made, with the year only when it is another year', () => {
    expect(madeWords(new Date(2026, 11, 24, 9, 30).getTime(), NOW)).toBe('Made Dec 24');
    expect(madeWords(new Date(2026, 0, 3).getTime(), NOW)).toBe('Made Jan 3');
    expect(madeWords(new Date(2025, 10, 30).getTime(), NOW)).toBe('Made Nov 30, 2025');
  });
  it('says nothing when the row has no real date (never a guess)', () => {
    for (const bad of [undefined, null, 0, -5, Number.NaN, 'Dec 24', NOW + 86_400_000 * 2]) expect(madeWords(bad, NOW), String(bad)).toBeNull();
  });
});

describe('savedPlanDetail', () => {
  const full = equipmentPreset('full', 'lb');
  const plan = (minutes: 45 | 60 | 75, experience: ExperienceId) => {
    const r = generate({ goals: ['muscle'], experience, days: 4, minutes, gym: { equipment: full.equipment, dumbbellRange: full.dumbbellRange }, place: 'full' });
    if (!r.ok) throw new Error(r.reason);
    return definitionPlan(r.plan)!;
  };
  it('three 4 day plans made the same day, by minutes and experience, read differently', () => {
    const made = new Date(2026, 11, 24, 10).getTime();
    const lines = [plan(45, '3y'), plan(75, '3y'), plan(60, 'new')].map((p) => savedPlanDetail(p, made, NOW));
    expect(new Set(lines).size).toBe(3);
    for (const l of lines) expect(l).toMatch(/^About \d+ min · Made Dec 24$/);
  });
  it('an old row with no date shows only the length', () => {
    expect(savedPlanDetail(plan(45, '3y'), undefined, NOW)).toMatch(/^About \d+ min$/);
  });
});
