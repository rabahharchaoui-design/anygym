// Issue 19, round 2: a swap the app makes by itself (the gym lacks the gear) follows Go easy on, as
// Replace does. A knees plan built at a full gym, run where there is no leg press, never gets a loaded
// squat; with nothing the list allows, the row says nothing fits, as for any missing gear.
import { describe, expect, it, vi } from 'vitest';
import { generate } from '../../data/generator';
import { easyRule, profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { PLANS, registerSavedPlan } from '../../data/plans';
import { QUICK_DEPS } from '../../data/quick';
import { workoutAtGym } from '../../db/gymSwitch';
import { equipmentPreset } from '../../db/gyms';
import { adaptedPlanDay } from '../../db/planAdapt';
import { EQUIPMENT_IDS, type EquipmentId, type Gym, type Session } from '../../db/types';
import { nextUpSwaps } from '../../hooks/useNextUpSwaps';
import { EASY_ON } from '../intake/options';
import { planFit } from '../intake/planFit';
import type { GymKit } from '../picker';
import { dayIdOf, type Plan } from '../plans';
import { previewConcept } from '../quick';
import { patternOf, requiresOf, supports, swapCandidates, swapLine, workoutIdOf } from '../swap';
vi.setConfig({ testTimeout: 60_000 });

const RANGE = { min: 5, max: 50, step: 5 };
const preset = (k: 'full' | 'hotel'): GymKit => ({ equipment: equipmentPreset(k, 'lb').equipment, dumbbellRange: equipmentPreset(k, 'lb').dumbbellRange });
const kit = (...equipment: EquipmentId[]): GymKit => ({ equipment, dumbbellRange: equipment.includes('dumbbells') ? RANGE : null });
const GYMS: Record<string, GymKit> = {
  full: preset('full'),
  hotel: preset('hotel'),
  dumbbells: kit('dumbbells'),
  rack: kit('barbell_rack', 'flat_bench'),
  smith: kit('smith_machine', 'flat_bench'),
  bands: kit('resistance_bands'),
  none: kit(),
  everything: kit(...EQUIPMENT_IDS),
};
const gymOf = (g: string) => ({ id: g, ...GYMS[g]! }) as Gym;
const LEGS = new Set(['squat', 'hinge', 'lunge', 'quads isolation', 'hamstrings isolation', 'glutes']);
const JOINTS = EASY_ON.map((e) => e.id).filter((j) => j !== 'none');

const planFor = (easyOn: string[], days: number): Plan => {
  const r = generate({ goals: ['muscle'], experience: '1_2y', days, minutes: 45, gym: GYMS.full!, easyOn });
  if (!r.ok) throw new Error(r.reason);
  return registerSavedPlan(r.plan)!;
};
/** What the app put in by itself. */
const autos = (s: { swaps: { current: string; auto?: boolean }[] }) => s.swaps.filter((x) => x.auto).map((x) => x.current);
const sessionAt = (plan: Plan, d: number, g: string, started: { exerciseIds: string[]; swaps: Session['swaps'] }): Session => ({ id: 'x', gymId: g, planId: plan.id, dayId: dayIdOf(plan.days[d]!), weekIndex: 0, startedAt: 0, imported: false, exerciseIds: started.exerciseIds, swaps: started.swaps });

describe('a day started at another gym', () => {
  it.each(['hotel', 'dumbbells', 'rack', 'smith'])('a knees plan from a full gym at %s: a bodyweight squat for the leg press, never a loaded one', (g) => {
    const plan = planFor(['knees'], 3);
    let pressed = 0;
    plan.days.forEach((_, d) => {
      const before = plan.days[d]!.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
      const day = adaptedPlanDay(plan, d, 0, gymOf(g), {}, ['knees']);
      expect(day.exerciseIds.filter(easyRule(['knees'])!), `day ${d}`).toEqual([]);
      const press = day.swaps.find((s) => s.slot === 'leg-press');
      if (before.includes('leg-press')) {
        pressed++;
        expect(press).toEqual({ slot: 'leg-press', current: 'Bodyweight_Squat', auto: true, reason: 'no leg press here' });
        expect(swapLine(press)).toBe('Swapped: no leg press here');
      }
      if (before.some((id) => LEGS.has(patternOf(SWAP_DATA, id)!))) expect(day.exerciseIds.some((id) => LEGS.has(patternOf(SWAP_DATA, id)!)), `day ${d}: leg work`).toBe(true);
    });
    expect(pressed).toBeGreaterThan(0);
  });

  it('every joint, every plan day, every gym: the first allowed candidate, else nothing fits and says so', () => {
    let nothing = 0;
    for (const joint of JOINTS)
      for (const plan of [...PLANS, planFor([joint], 3), planFor([joint], 4)])
        plan.days.forEach((_, d) => {
          for (const g of Object.keys(GYMS)) {
            const rule = easyRule([joint])!;
            const day = adaptedPlanDay(plan, d, 0, gymOf(g), {}, [joint]);
            const at = `${joint} ${plan.id} day ${d} ${g}`;
            expect(autos(day).filter(rule), at).toEqual([]);
            for (const s of day.swaps.filter((x) => x.noFit)) {
              nothing++;
              expect(swapLine(s), at).toMatch(/^Nothing fits: no .+ here\. Skip it\.$/);
              // Truly nothing: whatever this gym could do in its place is ruled out or already in the day.
              const mode = swapCandidates(SWAP_DATA, s.slot, GYMS[g]!, { exclude: day.exerciseIds }).map(workoutIdOf);
              expect(mode.filter((id) => !rule(id)), at).toEqual([]);
            }
            // The plan's own moves are never touched where the gym has their gear.
            for (const s of day.swaps) expect(supports(requiresOf(SWAP_DATA, s.slot)!, GYMS[g]!), at).toBe(false);
          }
        });
    expect(nothing).toBeGreaterThan(0);
  });
});

describe('every other automatic swap agrees', () => {
  it('switching gym in the middle of a workout, there and back', () => {
    for (const joint of JOINTS) {
      const plan = planFor([joint], 3);
      const rule = easyRule([joint])!;
      plan.days.forEach((_, d) => {
        const session = sessionAt(plan, d, 'full', adaptedPlanDay(plan, d, 0, gymOf('full'), {}, [joint]));
        for (const g of Object.keys(GYMS)) {
          const moved = workoutAtGym(session, [], gymOf(g), [joint]);
          expect(autos(moved.state).filter(rule), `${joint} day ${d} ${g}`).toEqual([]);
          const back = workoutAtGym({ ...session, ...moved.state }, [], gymOf('full'), [joint]);
          expect(back.state.exerciseIds, `${joint} day ${d} ${g} and back`).toEqual(session.exerciseIds);
        }
      });
    }
    const plan = planFor(['knees'], 3);
    const at = plan.days.findIndex((x) => x.blocks.some((b) => b.items.some((i) => i.exerciseId === 'leg-press')));
    const session = sessionAt(plan, at, 'full', adaptedPlanDay(plan, at, 0, gymOf('full'), {}, ['knees']));
    expect(workoutAtGym(session, [], gymOf('rack'), ['knees']).changes).toContainEqual({ kind: 'swap', from: 'leg-press', to: 'Bodyweight_Squat', reason: 'no leg press here' });
  });

  it("Today's lines, Preview and the reveal's count are the day Start begins", () => {
    for (const joint of JOINTS) {
      const plan = planFor([joint], 3);
      for (const g of Object.keys(GYMS)) {
        const slots = new Set<string>();
        const none = new Set<string>();
        plan.days.forEach((_, d) => {
          const day = adaptedPlanDay(plan, d, 0, gymOf(g), {}, [joint]);
          for (const s of day.swaps) (s.noFit ? none : slots).add(s.slot);
          const lines = nextUpSwaps({ plan, dayIndex: d, weekIndex: 0, gym: gymOf(g), always: {}, easyOn: [joint] });
          expect(lines?.flatMap((c) => (c.kind === 'swap' ? [c.to] : [])), `${joint} ${g} day ${d}`).toEqual(autos(day));
          const preview = previewConcept({ plan, dayIndex: d, weekIndex: 0, gym: GYMS[g]!, trim: null, easyOn: [joint] }, QUICK_DEPS);
          for (const it of preview?.items ?? []) expect(day.exerciseIds, `${joint} ${g} day ${d}`).toContain(it.id);
        });
        const fit = planFit(SWAP_DATA, plan, { equipment: [...GYMS[g]!.equipment], ...(GYMS[g]!.dumbbellRange ? { dumbbellRange: GYMS[g]!.dumbbellRange } : {}) }, easyRule([joint]));
        expect([fit.swapped, [...fit.noFit].sort()], `${joint} ${g}`).toEqual([slots.size, [...none].sort()]);
      }
    }
  });
});

it('nothing on the list, or None: no rule at all, so every swap is as it was', () => {
  expect(easyRule(undefined)).toBeUndefined();
  expect(easyRule([])).toBeUndefined();
  expect(easyRule(['none'])).toBeUndefined();
  expect(easyRule(['knees'])!('barbell-back-squat')).toBe(true);
  expect(easyRule(['knees'])!('leg-press')).toBe(false);
  expect(profileFor('leg-press').legPress).toBe(true);
});

it('an older plan that holds a leg extension keeps it where the gym has it; elsewhere nothing that strains the knees goes in', () => {
  const plan = PLANS.find((p) => p.days.some((d) => d.blocks.some((b) => b.items.some((i) => patternOf(SWAP_DATA, i.exerciseId) === 'quads isolation'))))!;
  const strains = (id: string) => ['lunge', 'quads isolation'].includes(patternOf(SWAP_DATA, id)!) || (patternOf(SWAP_DATA, id) === 'squat' && !/leg-press|Bodyweight_Squat/.test(id));
  let held = 0;
  plan.days.forEach((x, d) => {
    const own = x.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)).filter((id) => patternOf(SWAP_DATA, id) === 'quads isolation');
    held += own.length;
    expect(adaptedPlanDay(plan, d, 0, gymOf('full'), {}, ['knees']).exerciseIds, `day ${d}`).toEqual(expect.arrayContaining(own));
    for (const g of Object.keys(GYMS)) expect(autos(adaptedPlanDay(plan, d, 0, gymOf(g), {}, ['knees'])).filter(strains), `day ${d} ${g}`).toEqual([]);
  });
  expect(held).toBeGreaterThan(0);
});
