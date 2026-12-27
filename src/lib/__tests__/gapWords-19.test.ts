// Why a movement is missing from a plan (SPEC 15): the gear is blamed only when the gym really has none for
// it. "Nothing here for lunges: that takes gear you don't have" was said to a full gym with sore knees.
import { describe, expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { SWAP_DATA } from '../../data/patterns';
import { EQUIPMENT_IDS } from '../../db/types';
import { gapLines, tooFewWords, yourJoints } from '../gapWords';
import type { Gap } from '../generator/types';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { DAYS, EASY_ON, EXPERIENCE, PLACES } from '../intake/options';
import { gymKitOf } from '../intake/planFit';
import { generatorInputOf, yourPlanWords } from '../intake/yourPlan';
import { supports, workoutIdOf, type Pattern } from '../swap';

const JOINTS = EASY_ON.map((e) => e.id).filter((j) => j !== 'none');
const full: IntakeAnswers = { goals: ['muscle'], experience: '1_2y', days: 3, minutes: 45, place: 'full', equipment: [...EQUIPMENT_IDS] };
const warningOf = (a: IntakeAnswers) => {
  const r = generate(generatorInputOf(a));
  if (!r.ok) throw new Error(r.reason);
  return yourPlanWords(r.applied, a, r.plan.daysPerWeek).warning ?? '';
};
const all = (p: Pattern) => SWAP_DATA.patterns[p].candidates;
const usable = (p: Pattern) => all(p).filter((c) => !c.timed || p === 'core');

describe('the sentence', () => {
  it('names each reason in plain words, one sentence per reason', () => {
    const gaps: Gap[] = [
      { pattern: 'horizontal pull', why: ['gear'] },
      { pattern: 'lunge', why: ['easy'], joints: ['knees'] },
      { pattern: 'quads isolation', why: ['easy'], joints: ['knees'] },
      { pattern: 'calves', why: ['never'] },
      { pattern: 'vertical push', why: ['level'] },
      { pattern: 'squat', why: [] },
    ];
    expect(gapLines(gaps)).toEqual([
      "Nothing here for rows: that takes gear you don't have.",
      'No lunges or leg extensions: you asked to go easy on your knees.',
      'No calf raises: you asked never to see them.',
      'No overhead presses: the ones that fit here take years to learn.',
    ]);
  });
  it('two reasons for one movement are both said', () => {
    expect(gapLines([{ pattern: 'lunge', why: ['easy', 'never'], joints: ['knees', 'hips'] }])).toEqual(['No lunges: you asked to go easy on your knees and hips, and you asked never to see the rest.']);
    expect(yourJoints(['lower_back'])).toBe('your lower back');
  });
  it('a day that cannot be built blames the gear only when gear is missing', () => {
    expect(tooFewWords('Upper', 1, 3, [{ pattern: 'horizontal pull', why: ['gear'] }])).toBe('Not enough moves fit your equipment for Upper: 1 of 3.');
    expect(tooFewWords('Lower', 2, 3, [{ pattern: 'lunge', why: ['easy'], joints: ['knees'] }])).toBe('Not enough moves left for Lower: 2 of 3. No lunges: you asked to go easy on your knees.');
  });
});

describe('the reason the generator records', () => {
  it('a full gym with sore knees is told about the knees, never about gear', () => {
    let said = 0;
    for (const days of DAYS)
      for (const { id: experience } of EXPERIENCE)
        for (const minutes of [30, 45, 60, 75] as const) {
          const w = warningOf({ ...full, days, experience, minutes, easyOn: ['knees'] });
          expect(w, `${days} ${experience} ${minutes}`).not.toContain('gear');
          if (/No lunges.*: you asked to go easy on your knees\./.test(w)) said++;
        }
    expect(said).toBeGreaterThan(20);
  });
  it('the never list: a movement with every exercise on it says so', () => {
    const never = usable('lunge').map(workoutIdOf);
    const seen = DAYS.map((days) => warningOf({ ...full, days, minutes: 75, never }));
    expect(seen.join(' ')).toContain('No lunges: you asked never to see them.');
    expect(seen.join(' ')).not.toContain('gear');
  });
  it('every place, level and joint: a gear gap has no exercise this gym can do, any other gap has one or is ruled out everywhere', () => {
    const why = new Set<string>();
    for (const { id: place } of PLACES)
      for (const { id: experience } of EXPERIENCE)
        for (const days of DAYS)
          for (const joint of [undefined, ...JOINTS]) {
            const a: IntakeAnswers = { ...full, place, equipment: presetEquipment(place), experience, days, ...(joint ? { easyOn: [joint] } : {}) };
            const r = generate(generatorInputOf(a));
            const gaps = r.ok ? r.applied.gapWhy : r.gapWhy;
            expect(gaps!.map((g) => g.pattern)).toEqual(r.ok ? r.applied.gaps : r.gaps);
            for (const g of gaps!) {
              g.why.forEach((w) => why.add(w));
              const here = usable(g.pattern).some((c) => supports(c.requires, gymKitOf(a)));
              if (g.why[0] === 'gear') expect(here, `${place} ${g.pattern}`).toBe(false);
              if (g.why.includes('level')) expect(experience).not.toBe('3y');
              if (g.why.includes('easy')) expect(g.joints).toEqual([joint]);
              if (!joint) expect(g.why).not.toContain('easy');
            }
          }
    expect([...why]).toEqual(expect.arrayContaining(['gear', 'easy', 'level']));
  });
});
