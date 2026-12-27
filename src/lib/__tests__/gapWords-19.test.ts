// Why a movement is missing from a plan (SPEC 15): the gear is blamed only when the gym really has none for
// it. "Nothing here for lunges: that takes gear you don't have" was said to a full gym with sore knees.
import { describe, expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { SWAP_DATA } from '../../data/patterns';
import { EQUIPMENT_IDS } from '../../db/types';
import { becauseWords, gapLines, tooFewWords, yourJoints } from '../gapWords';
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
      'No calf raises: you asked never to see the ones that fit here.',
      'No overhead presses: the ones that fit here take years to learn.',
    ]);
  });
  // Every set of reasons, with one, two and three moves behind it.
  const joints = ['knees'];
  it.each([
    [['easy'], 1, 'you asked to go easy on your knees'],
    [['easy'], 2, 'you asked to go easy on your knees'],
    [['easy'], 3, 'you asked to go easy on your knees'],
    [['never'], 1, 'you asked never to see the one that fits here'],
    [['never'], 2, 'you asked never to see the ones that fit here'],
    [['never'], 3, 'you asked never to see the ones that fit here'],
    [['level'], 1, 'the one that fits here takes years to learn'],
    [['level'], 2, 'the ones that fit here take years to learn'],
    [['level'], 3, 'the ones that fit here take years to learn'],
    [['easy', 'never'], 1, 'you asked to go easy on your knees, and never to see the other one'],
    [['easy', 'never'], 2, 'you asked to go easy on your knees, and never to see the others'],
    [['easy', 'never'], 3, 'you asked to go easy on your knees, and never to see the others'],
    [['easy', 'level'], 1, 'you asked to go easy on your knees, and the other one takes years to learn'],
    [['easy', 'level'], 2, 'you asked to go easy on your knees, and the others take years to learn'],
    [['easy', 'level'], 3, 'you asked to go easy on your knees, and the others take years to learn'],
    [['never', 'level'], 1, 'you asked never to see one of the ones that fit here, and the last one takes years to learn'],
    [['never', 'level'], 2, 'you asked never to see some of the ones that fit here, and the rest take years to learn'],
    [['never', 'level'], 3, 'you asked never to see some of the ones that fit here, and the rest take years to learn'],
    [['easy', 'never', 'level'], 1, 'you asked to go easy on your knees and never to see one of the others, and the last one takes years to learn'],
    [['easy', 'never', 'level'], 2, 'you asked to go easy on your knees and never to see some of the others, and the rest take years to learn'],
    [['easy', 'never', 'level'], 3, 'you asked to go easy on your knees and never to see some of the others, and the rest take years to learn'],
    [['new'], 1, 'a brand new lifter starts on machines here'],
  ] as const)('%j with %i: %s', (why, n, says) => {
    const count = { ...((why as readonly string[]).includes('never') ? { never: n } : {}), ...((why as readonly string[]).includes('level') ? { level: n } : {}) };
    expect(becauseWords({ why, ...(why[0] === 'easy' ? { joints } : {}), count })).toBe(says);
  });
  it('one of one kind and more of the other still agree', () => {
    expect(becauseWords({ why: ['never', 'level'], count: { never: 1, level: 2 } })).toBe('you asked never to see one of the ones that fit here, and the rest take years to learn');
    expect(becauseWords({ why: ['easy', 'never', 'level'], joints, count: { never: 3, level: 1 } })).toBe('you asked to go easy on your knees and never to see some of the others, and the last one takes years to learn');
  });
  it.each([
    [1, 'No overhead presses: the one that fits here takes years to learn.'],
    [2, 'No overhead presses or rows: the ones that fit here take years to learn.'],
    [3, 'No overhead presses, rows or curls: the ones that fit here take years to learn.'],
    [4, 'No overhead presses, rows or others: the ones that fit here take years to learn.'],
  ])('%i movements with one move each are said together', (n, says) => {
    const patterns: Pattern[] = ['vertical push', 'horizontal pull', 'biceps', 'calves'];
    expect(gapLines(patterns.slice(0, n).map((pattern) => ({ pattern, why: ['level'], count: { level: 1 } })))).toEqual([says]);
  });
  it('every joint is named', () => {
    expect(gapLines([{ pattern: 'lunge', why: ['easy'], joints: ['knees', 'hips', 'neck', 'wrists'] }])).toEqual(['No lunges: you asked to go easy on your knees, hips, neck and wrists.']);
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
    expect(seen.join(' ')).toContain('No lunges: you asked never to see the ones that fit here.');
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
