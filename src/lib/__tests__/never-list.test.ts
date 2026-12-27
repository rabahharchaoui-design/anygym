// "Never" means never, by what the choice stands for: each choice that used to stand for nothing, or for only
// part of what its name says, against every place the app picks a move. The moves are written out here, not
// read from the resolver under test.
import { describe, expect, it, vi } from 'vitest';
import { easedPick } from '../../data/easedPlan';
import { generate } from '../../data/generator';
import { neverRuleOf } from '../../data/neverList';
import { profileFor, upNextPool } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { PLANS } from '../../data/plans';
import { QUICK_DEPS } from '../../data/quick';
import { equipmentPreset } from '../../db/gyms';
import { swapChoicesOf, type ChoiceReads } from '../../screens/workout/swapChoices';
import { baseInput } from '../../screens/quick/quickInput';
import type { IntakeAnswers } from '../intake/funnel';
import { explainPick } from '../intake/planPick';
import { generatorInputOf, yourPlanWords } from '../intake/yourPlan';
import { upNextIdeas } from '../order';
import type { GymKit } from '../picker';
import { planConcept } from '../quick';
import { builderPool } from '../quickBuilder';
import { buildTarget } from '../quickTargets';
import { workoutIdOf } from '../swap';
vi.setConfig({ testTimeout: 60_000 });

const BROKEN: Record<string, readonly string[]> = {
  'bicep-curl': ['Dumbbell_Bicep_Curl'],
  'chest-fly': ['Dumbbell_Flyes'],
  'leg-curl': ['machine-lying-leg-curl', 'Seated_Leg_Curl'],
  'rear-delt-fly': ['Reverse_Flyes', 'Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench'],
  'bulgarian-split-squat': ['Split_Squat_with_Dumbbells'],
  'narrow-grip-lat-pulldown': ['Close-Grip_Front_Lat_Pulldown', 'V-Bar_Pulldown'],
  'cable-rope-tricep-extension': ['Triceps_Pushdown_-_Rope_Attachment', 'cable-overhead-tricep-extension'],
  'cable-tricep-pushdown': ['cable-tricep-pushdown', 'Triceps_Pushdown_-_Rope_Attachment'],
  'leg-press': ['leg-press', 'machine-leg-press'],
  'machine-leg-press': ['leg-press', 'machine-leg-press'],
  'leg-extension': ['leg-extension', 'Single-Leg_Leg_Extension'],
  'machine-seated-leg-extension': ['leg-extension', 'Single-Leg_Leg_Extension'],
  'dumbbell-lateral-raise': ['dumbbell-lateral-raise', 'Seated_Side_Lateral_Raise'],
};
const full = equipmentPreset('full', 'lb');
const GYMS: Record<string, GymKit> = {
  full: { equipment: full.equipment, dumbbellRange: full.dumbbellRange },
  dumbbells: { equipment: ['dumbbells', 'adjustable_bench'], dumbbellRange: { min: 5, max: 50, step: 5 } },
};
const answers = (g: string, never?: string[]): IntakeAnswers => ({ place: g === 'full' ? 'full' : 'home', equipment: [...GYMS[g]!.equipment], dumbbellRange: GYMS[g]!.dumbbellRange!, experience: '1_2y', days: 3, minutes: 60, goals: ['muscle'], ...(never ? { never } : {}) });
const inPlan = (raw: unknown) => [...JSON.stringify(raw).matchAll(/"id":"([^"]+)"/g)].map((m) => m[1]!);
const each = Object.entries(BROKEN).flatMap(([id, moves]) => Object.keys(GYMS).map((g) => [id, g, moves] as const));

describe('a move on the never list is on no surface', () => {
  it('without the list these moves do come up, so the checks below say something', () => {
    const seen = new Set<string>();
    for (const g of Object.keys(GYMS)) {
      for (const p of upNextPool(GYMS[g]!)) seen.add(p.id);
      for (const c of builderPool({ base: baseInput(answers(g), GYMS[g]!, undefined), minutes: 60, recent: [] }, QUICK_DEPS).cards) seen.add(c.item.id);
    }
    expect(Object.values(BROKEN).flat().filter((id) => !seen.has(id))).toEqual([]);
    const plan = generate(generatorInputOf(answers('dumbbells')));
    expect(plan.ok && inPlan(plan.plan)).toContain('Dumbbell_Bicep_Curl');
  });

  it.each(each)('%s at %s: a new plan, and the reveal counts it', (id, g, moves) => {
    for (const days of [2, 3, 4, 5, 6] as const)
      for (const experience of ['new', '1_2y', '3y'] as const) {
        const a = { ...answers(g, [id]), days, experience } as IntakeAnswers;
        const r = generate(generatorInputOf(a));
        if (!r.ok) continue;
        expect(inPlan(r.plan).filter((x) => moves.includes(x)), `${days} days ${experience}`).toEqual([]);
        expect(r.applied.never).toBe(1);
        expect(yourPlanWords(r.applied, a, days).reason).toContain('without the one you never want');
      }
  });

  it.each(Object.keys(BROKEN))('%s: a shipped plan is never called "Your plan", and one made around sore joints leaves it out or says it stays', (id) => {
    for (const p of PLANS) expect(explainPick(p, answers('full', [id])).check).toBe(false);
    let made = 0;
    for (const g of Object.keys(GYMS))
      for (const joint of ['lower_back', 'wrists', 'neck'] as const)
        for (const days of [3, 5] as const) {
          const eased = easedPick({ ...answers(g, [id]), days, easyOn: [joint] });
          if (!eased) continue;
          made++;
          const left = inPlan(eased.raw).filter((x) => x === id || BROKEN[id]!.includes(x));
          expect(left.length === 0 || eased.eased.moves.some((m) => m.why === 'never' && m.days.some((d) => d.stays)), `${g} ${joint} ${left}`).toBe(true);
        }
    expect(made).toBeGreaterThan(0);
  });

  it.each(each)('%s at %s: Up next', (id, g, moves) => {
    // Said in the intake, or hidden on a card since.
    for (const person of [{ intake: { never: [id] } }, { dislikes: { never: [id] } }])
      for (const done of [[], ['dumbbell-bench-press'], ['single-arm-dumbbell-row', 'dumbbell-bench-press', 'Dumbbell_Lunges']]) {
        const ids = upNextIdeas(done.map((x) => profileFor(x)), upNextPool(GYMS[g]!, neverRuleOf(person)), { sameAs: SWAP_DATA.sameAs, experience: '3y' }, 99).map((i) => i.profile.id);
        expect(ids.length).toBeGreaterThan(5);
        expect(ids.filter((x) => moves.includes(x))).toEqual([]);
      }
  });

  it.each(each)('%s at %s: Replace, from every move of the same ladder', (id, g, moves) => {
    const reads = (row: string, never?: string[]): ChoiceReads => ({ swaps: undefined, exerciseIds: [row], kit: GYMS[g]!, workout: 'w', easyOn: undefined, never, alwaysOf: () => undefined, entryOf: () => undefined, slotEntryOf: () => undefined, nameOf: (x) => x, loadTypeOf: () => undefined, rxOf: undefined });
    for (const l of Object.values(SWAP_DATA.patterns))
      if (l.candidates.some((c) => moves.includes(workoutIdOf(c))))
        for (const row of l.candidates.map(workoutIdOf)) {
          const before = swapChoicesOf(row, reads(row)), after = swapChoicesOf(row, reads(row, [id]));
          expect(after.choices.map((c) => c.id)).toEqual(before.choices.map((c) => c.id).filter((x) => !moves.includes(x)));
          expect(!!after.neverLeft, row).toBe(after.choices.length < before.choices.length);
        }
  });

  it.each(each)('%s at %s: Quick, its rows, its swipe builder and "Your plan, short"', (id, g, moves) => {
    const base = baseInput(answers(g, [id]), GYMS[g]!, undefined);
    const shown = builderPool({ base, minutes: 60, recent: [] }, QUICK_DEPS).cards.map((c) => c.item.id);
    for (const minutes of [15, 30, 45, 60] as const)
      for (const t of ['push', 'pull', 'legs', 'chest', 'back', 'full'] as const) {
        const b = buildTarget({ id: t, builds: t }, { base, minutes, recent: [] }, QUICK_DEPS);
        if (b.ok) shown.push(...b.concept.items.map((it) => it.id));
      }
    for (const plan of PLANS) plan.days.forEach((_, dayIndex) => shown.push(...(planConcept({ plan, dayIndex, weekIndex: 0, minutes: 60, gym: GYMS[g]!, never: [id], experience: '1_2y' }, QUICK_DEPS)?.items ?? []).map((it) => it.id)));
    expect(shown.length).toBeGreaterThan(20);
    expect(shown.filter((x) => x === id || moves.includes(x))).toEqual([]);
  });

  it('two choices are counted as two, and a loved one is found by what it stands for', () => {
    const r = generate(generatorInputOf(answers('dumbbells', ['bicep-curl', 'chest-fly'])));
    expect(r.ok && r.applied.never).toBe(2);
    const love = generate(generatorInputOf({ ...answers('dumbbells'), love: ['bicep-curl'] }));
    expect(love.ok && love.applied.loved).toEqual(['bicep-curl']);
    // Never wins over love.
    const both = generate(generatorInputOf({ ...answers('dumbbells', ['Dumbbell_Bicep_Curl']), love: ['bicep-curl'] }));
    expect(both.ok && inPlan(both.plan)).not.toContain('Dumbbell_Bicep_Curl');
  });
});
