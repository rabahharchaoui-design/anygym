// Why a focus pick got no exercise (SPEC 15): the reason the generator records for a gap, in the same words
// (lib/gapWords.ts). Sore shoulders were told that triceps "needs equipment you do not have here".
import { describe, expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { focusFacts } from '../../data/focus';
import { profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { EQUIPMENT_IDS } from '../../db/types';
import { focusFit } from '../intake/focusFit';
import { presetEquipment, type IntakeAnswers } from '../intake/funnel';
import { EASY_ON, EXPERIENCE, FOCUS_PICKS, PLACES, type FocusPickId } from '../intake/options';
import { gymKitOf } from '../intake/planFit';
import { generatorInputOf, yourPlanWords } from '../intake/yourPlan';
import { readFocusReport } from '../plan/focusMetadata';
import { focusPassed, focusSummary } from '../plan/focusPriority';
import type { FocusResult } from '../plan/focus';
import { focusLine, focusRow, focusSaysGap } from '../plan/focusWords';
import { supports, workoutIdOf, type Pattern } from '../swap';

const base: IntakeAnswers = { goals: ['muscle'], experience: '1_2y', days: 3, minutes: 45 };
/** A bench and nothing else: the bench dip is the one triceps move. (Dumbbells count only with their range, which the questions always ask.) */
const homeBench: IntakeAnswers = { ...base, place: 'home', equipment: ['flat_bench'] };
const full: IntakeAnswers = { ...base, place: 'full', equipment: [...EQUIPMENT_IDS] };
const reveal = (a: IntakeAnswers) => {
  const r = generate(generatorInputOf(a));
  if (!r.ok) throw new Error(r.reason);
  const report = r.applied.focusReport!;
  return { report, line: focusFit(a, report, () => undefined)?.line ?? '', warning: yourPlanWords(r.applied, a, r.plan.daysPerWeek).warning ?? '' };
};
/** Every lift of the ladders that trains this pick itself. */
const liftsFor = (pick: FocusPickId) => Object.values(SWAP_DATA.patterns).flatMap((l) => l.candidates).filter((c) => !c.timed && profileFor(workoutIdOf(c)).role === 'lift' && focusFacts(workoutIdOf(c), profileFor(workoutIdOf(c))).picks.includes(pick));

describe('a focus pick with no exercise says the real reason', () => {
  it.each([
    ['home with a bench only, triceps, sore shoulders', homeBench, ['triceps'], 'shoulders', 'Triceps gets no exercise of its own: you asked to go easy on your shoulders.'],
    ['no gear, front shoulders, sore shoulders', { ...base, place: 'home', equipment: [] }, ['front_delts'], 'shoulders', 'Front shoulders gets no exercise of its own: you asked to go easy on your shoulders.'],
    ['a full gym, front shoulders, sore shoulders', full, ['front_delts'], 'shoulders', 'Front shoulders gets no exercise of its own: you asked to go easy on your shoulders.'],
  ] as const)('%s', (_, who, picks, joint, says) => {
    const a = { ...who, equipment: [...who.equipment!], focusPicks: [...picks, 'abs'], focus: [], easyOn: [joint] } as IntakeAnswers;
    const { report, line } = reveal(a);
    expect(line).toContain(says);
    expect(line).not.toMatch(/equipment|yet/);
    expect(report.priorities[0]!.gear).toBeUndefined();
    expect(focusRow(report.priorities[0]!)).toMatchObject({ amount: null, tag: 'no exercise', detail: `Easy on your ${joint}` });
    expect(focusLine(report.priorities[0]!, 'a week')[1]).toBe(`no exercise: you asked to go easy on your ${joint}`);
    expect(focusPassed(report) ?? '').not.toMatch(/equipment|exercises yet/);
    expect(focusSummary(report) ?? '').not.toContain('no exercise');
    expect(readFocusReport(structuredClone(report))).toEqual(report);
  });
  it('no gear, hamstrings, sore knees: Split Squats train the quads, so it is the gear that is missing, not the knees', () => {
    const { report, line } = reveal({ ...base, place: 'home', equipment: [], focusPicks: ['hamstrings', 'abs'], easyOn: ['knees'] });
    expect(line).toContain('Hamstrings has no exercise of its own with this equipment');
    expect(report.priorities[0]!.blocked).toBeUndefined();
  });
  it('two picks for one joint are said once', () => {
    expect(reveal({ ...homeBench, focusPicks: ['front_delts', 'triceps', 'abs'], easyOn: ['shoulders'] }).line).toContain('Front shoulders and Triceps get no exercise of their own: you asked to go easy on your shoulders.');
  });
  it('the plan line and the focus line never say the same thing twice, and what only one says stays', () => {
    const a: IntakeAnswers = { ...homeBench, focusPicks: ['triceps', 'abs'], easyOn: ['shoulders'] };
    const { line, warning } = reveal(a);
    expect(line).toContain('Triceps gets no exercise of its own: you asked to go easy on your shoulders.');
    expect(warning).not.toContain('triceps');
    expect(reveal({ ...a, focusPicks: ['abs'] }).warning).toContain('No triceps moves: you asked to go easy on your shoulders.');
    // Another reason is another line: gear for the curls, the shoulders for the presses.
    const bare = reveal({ ...base, place: 'home', equipment: [], focusPicks: ['front_delts', 'abs'], easyOn: ['shoulders'] });
    expect(bare.line).toContain('Front shoulders gets no exercise of its own: you asked to go easy on your shoulders.');
    expect(bare.warning).toContain("that takes gear you don't have.");
  });
  it('the table of movements and picks is what the exercises say', () => {
    for (const [pattern, ladder] of Object.entries(SWAP_DATA.patterns)) {
      const lifts = ladder.candidates.map(workoutIdOf).filter((id) => profileFor(id).role === 'lift');
      const every = FOCUS_PICKS.map((p) => p.id).filter((p) => lifts.length && lifts.every((id) => focusFacts(id, profileFor(id)).picks.includes(p)));
      const said = FOCUS_PICKS.map((p) => p.id).filter((id) => focusSaysGap({ pattern: pattern as Pattern, why: ['gear'] }, [{ id, total: 0, extra: 0, state: 'no_move', gear: true } as FocusResult]));
      expect(said, pattern).toEqual(every);
    }
  });
  it('the never list and years of training have their own words', () => {
    const never = liftsFor('calves').map(workoutIdOf);
    expect(reveal({ ...full, focusPicks: ['calves', 'abs'], never }).line).toContain('Calves gets no exercise of its own: you asked never to see the ones that fit here.');
    const front = { ...base, place: 'home' as const, equipment: [], focusPicks: ['front_delts' as const, 'abs' as const] };
    expect(reveal(front).line).toContain('Front shoulders gets no exercise of its own: the one that fits here takes years to learn.');
    expect(reveal({ ...front, experience: '3y' }).line).not.toContain('Front shoulders gets no');
  });
  it('a brand new lifter kept on the machines is told that, never that the app has no exercise', () => {
    expect(reveal({ ...full, experience: 'new', focusPicks: ['upper_chest', 'abs'] }).line).toContain('Upper chest gets no exercise of its own: a brand new lifter starts on machines here.');
  });
  it('gear is still gear, and room is never blamed for a joint', () => {
    expect(reveal({ ...base, place: 'home', equipment: [], focusPicks: ['biceps', 'abs'], easyOn: ['knees'] }).line).toMatch(/Biceps (needs equipment you do not have here|has no exercise of its own with this equipment)/);
    const old = reveal({ ...base, place: 'home', equipment: [], focus: ['shoulders'], easyOn: ['shoulders'] });
    expect(old.warning).not.toContain('No room for extra shoulders work');
    expect(old.line).toContain('you asked to go easy on your shoulders');
  });
  it('every place, level, joint and pick: gear is said only where this gym has none for it', () => {
    let blocked = 0;
    for (const { id: place } of PLACES)
      for (const equipment of [presetEquipment(place), []])
        for (const { id: experience } of EXPERIENCE)
          for (const joint of EASY_ON.map((e) => e.id))
            for (const { id: pick } of FOCUS_PICKS.filter((p) => p.id !== 'balance' && p.id !== 'mobility')) {
              const a: IntakeAnswers = { ...base, place, equipment, experience, easyOn: [joint], focusPicks: [pick] };
              const r = generate(generatorInputOf(a));
              if (!r.ok) continue;
              const p = r.applied.focusReport!.priorities[0]!;
              if (p.state !== 'no_move') continue;
              const here = liftsFor(pick).some((c) => supports(c.requires, gymKitOf(a)));
              const at = `${place} ${equipment.length} ${experience} ${joint} ${pick}`;
              if (p.blocked) blocked++;
              if (p.gear || (p.helped && !p.blocked)) expect(here, at).toBe(false);
              if (here) expect(p.blocked, at).toBeDefined();
              if (p.blocked?.why.includes('easy')) expect(p.blocked.joints, at).toEqual([joint]);
            }
    expect(blocked).toBeGreaterThan(20);
  }, 120_000);
  it('a stored reason is checked like the rest of the report', () => {
    const { report } = reveal({ ...full, focusPicks: ['front_delts', 'abs'], easyOn: ['shoulders'] });
    const bad = (blocked: unknown) => readFocusReport({ ...report, priorities: [{ ...report.priorities[0], blocked }] });
    for (const x of ['easy', {}, { why: [] }, { why: ['gear'] }, { why: ['easy'] }, { why: ['easy'], joints: ['elbow'] }, { why: ['level'], count: { level: 'one' } }]) expect(bad(x), JSON.stringify(x)).toBeUndefined();
    expect(bad(undefined)).toBeDefined();
  });
});
