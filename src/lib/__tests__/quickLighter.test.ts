// A lead lighter than the gym has for its target (a bodyweight or small move while a heavier big lift
// for that target is here) is never called the day's main lift: no "biggest", no "big lift" in its
// note (CoachFact.main, lib/quickLighter.ts). The builds the tester printed on Dec 25, then a sweep.
import { describe, expect, it } from 'vitest';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import { QUICK_DEPS } from '../../data/quick';
import { COACH_FACTS, factById } from '../../data/coachFacts';
import { presetEquipment } from '../intake/funnel';
import { kindOf } from '../generator/pick';
import type { GeneratorInput } from '../generator';
import type { GymKit } from '../picker';
import { AREA_RULES, FALLBACK_RULES, isCompound } from '../order';
import { QUICK_MINUTES, quickDepsFor, type Concept } from '../quick';
import type { TrainTargetId } from '../quickCards';
import { sureGear } from '../quickDeck';
import { buildTarget } from '../quickTargets';
import { STYLES } from '../quickStyles';
import { requiresOf, workoutIdOf, type Pattern } from '../swap';

const MAIN = /\b(biggest|big lifts?)\b/i;
const GYMS: Record<string, GymKit> = {
  none: { equipment: [], dumbbellRange: null },
  bands: { equipment: ['resistance_bands'], dumbbellRange: null },
  dumbbells: { equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } },
  rackOnly: { equipment: ['barbell_rack', 'flat_bench'], dumbbellRange: null },
  hotel: { equipment: presetEquipment('hotel'), dumbbellRange: { min: 5, max: 50, step: 5 } },
  full: { equipment: [...EQUIPMENT_IDS] as EquipmentId[], dumbbellRange: { min: 5, max: 100, step: 5 } },
};
const TARGETS: readonly TrainTargetId[] = ['push', 'pull', 'legs', 'chest', 'back', 'full'];
const AREA: Partial<Record<TrainTargetId, { main: readonly Pattern[]; angle: readonly Pattern[] }>> = { chest: AREA_RULES.chest, back: AREA_RULES.back, legs: AREA_RULES.legs, push: FALLBACK_RULES.chest.rule, pull: FALLBACK_RULES.back.rule };
const patternsOf = (t: TrainTargetId): Pattern[] => (t === 'full' ? STYLES.circuit.variants.flatMap((v) => v.slots.map((s) => s.pattern)) : [...AREA[t]!.main, ...AREA[t]!.angle]);

const build = (t: TrainTargetId, gym: GymKit, minutes: number, extra: Partial<GeneratorInput> = {}) => buildTarget({ id: t, builds: t }, { base: { goals: ['muscle'], gym, ...extra }, minutes, recent: [] }, QUICK_DEPS);

/** The lead is bodyweight or a small move, and a heavier big lift for the target is here for this person. */
function lighterLead(t: TrainTargetId, c: Concept, base: GeneratorInput): boolean {
  const deps = quickDepsFor(base, QUICK_DEPS);
  const lead = deps.profile(c.items[0]!.id);
  const req = requiresOf(deps.data, c.items[0]!.id);
  if (isCompound(lead) && !(req && kindOf(req) === 'body')) return false;
  return patternsOf(t).some((p) => deps.data.patterns[p].candidates.some((x) => !x.timed && isCompound(deps.profile(workoutIdOf(x))) && deps.profile(workoutIdOf(x)).load > lead.load && deps.usable(workoutIdOf(x)) && sureGear(deps.data, workoutIdOf(x), base.gym)));
}

describe('a lighter lead is never called the main lift', () => {
  it('the facts file: every fact with main lift words is marked main, and each role keeps a plain fact without them', () => {
    for (const f of COACH_FACTS) if (['first', 'angle', 'compound'].includes(f.role) && MAIN.test(`${f.line} ${f.more}`)) expect(f.main, f.id).toBe(true);
    for (const id of ['first-fresh', 'angle-fresh', 'compound-fresh']) expect(MAIN.test(`${factById(id)!.line} ${factById(id)!.more}`), id).toBe(false);
  });

  it("the tester's builds: a rack and bench gym leads Chest and Push with the bench (15 min does not fit), never push ups called the biggest lift", () => {
    for (const experience of ['months', '3y'] as const)
      for (const t of ['chest', 'push'] as const) {
        const r = build(t, GYMS.rackOnly!, 15, { experience });
        if (r.ok) for (const it of r.concept.items) expect(`${it.why} ${it.more}`, `${t} ${it.id}`).not.toMatch(MAIN);
        else expect(r.reason).toBe('no-fit');
        const at30 = build(t, GYMS.rackOnly!, 30, { experience });
        expect(at30.ok && at30.concept.items[0]!.id, `${t} 30`).toBe('Barbell_Bench_Press_-_Medium_Grip');
      }
    // A full gym's Back day at 15 min: the barbell row leads it or it does not fit (PLAN 3.5f best gear first).
    expect(build('back', GYMS.full!, 15, { experience: '1_2y' })).toMatchObject({ ok: false, reason: 'no-fit' });
  });

  it('a sweep over gyms, lifters, goals, times and targets: no lighter lead says biggest or big lift', () => {
    let lighter = 0;
    for (const gym of Object.values(GYMS))
      for (const experience of [undefined, 'months', '1_2y', '3y'] as const)
        for (const goal of ['muscle', 'strength'] as const)
          for (const minutes of QUICK_MINUTES)
            for (const t of TARGETS) {
              const base: GeneratorInput = { goals: [goal], gym, ...(experience ? { experience } : {}) };
              const r = buildTarget({ id: t, builds: t }, { base, minutes, recent: [] }, QUICK_DEPS);
              if (!r.ok || !lighterLead(t, r.concept, base)) continue;
              lighter++;
              const lead = r.concept.items[0]!;
              expect(`${lead.why} ${lead.more}`, `${t} ${minutes} ${experience} ${goal} ${lead.id}`).not.toMatch(MAIN);
            }
    expect(lighter).toBeGreaterThan(0);
  });
});
