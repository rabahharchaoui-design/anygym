// Quick's plan day keeps an "Always use this" pick as Start does, on the never list or not, and says so.
import { describe, expect, it } from 'vitest';
import { PLANS } from '../../data/plans';
import { SWAP_DATA } from '../../data/patterns';
import { QUICK_DEPS } from '../../data/quick';
import { equipmentPreset } from '../../db/gyms';
import { adaptedPlanDay } from '../../db/planAdapt';
import type { Gym } from '../../db/types';
import { planConcept, previewConcept } from '../quick';
import { neverRule } from '../neverList';

const FULL = { id: 'full', equipment: equipmentPreset('full', 'lb').equipment, dumbbellRange: equipmentPreset('full', 'lb').dumbbellRange } as Gym;
const FIVE = PLANS.find((p) => p.id === 'five-day-split')!;
const SLOT = 'machine-seated-chest-fly';
const DAY = FIVE.days.findIndex((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === SLOT)));
const quick = (always: Record<string, string>, never: string[], easyOn: string[] = []) => planConcept({ plan: FIVE, dayIndex: DAY, weekIndex: 0, minutes: 75, gym: FULL, always, never, easyOn }, QUICK_DEPS)!;
const fly = (c: ReturnType<typeof quick>) => c.items.find((i) => i.slot === SLOT);

describe('an "Always use this" pick in Quick, "Your plan"', () => {
  it.each([[['chest-fly']], [['Dumbbell_Flyes']], [[]]])('picked, never = %j: the pick, as Start gives it, and the reason is that they picked it', (never) => {
    const always = { [SLOT]: 'Dumbbell_Flyes' };
    expect(adaptedPlanDay(FIVE, DAY, 0, FULL, always, undefined, never).exerciseIds).toContain('Dumbbell_Flyes');
    const it = fly(quick(always, never))!;
    expect(it).toMatchObject({ id: 'Dumbbell_Flyes', origin: 'Dumbbell_Flyes', standsIn: { from: 'Machine Seated Chest Fly', reason: 'you always use this one' } });
    expect(previewConcept({ plan: FIVE, dayIndex: DAY, weekIndex: 0, gym: FULL, always, trim: null, never }, QUICK_DEPS)!.items.find((x) => x.slot === SLOT)!.standsIn).toEqual(it.standsIn);
  });

  it("no pick: the plan's own move stays, and one on the list is never shown", () => {
    expect(fly(quick({}, ['chest-fly']))).toMatchObject({ id: SLOT });
    expect(fly(quick({}, [SLOT]))?.id).not.toBe(SLOT);
  });
});

it('every plan day: what Quick shows is what Start begins, or its own change, which is never on the list and says a true reason', () => {
  let changed = 0;
  for (const plan of PLANS)
    plan.days.forEach((_, d) => {
      const never = plan.days[d]!.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)).filter((_, i) => i % 3 === 0);
      const rule = neverRule(SWAP_DATA, never);
      const day = adaptedPlanDay(plan, d, 0, FULL, {}, undefined, never);
      for (const it of planConcept({ plan, dayIndex: d, weekIndex: 0, minutes: 75, gym: FULL, never }, QUICK_DEPS)?.items ?? []) {
        const at = `${plan.id} day ${d + 1} ${it.slot}`;
        expect(rule(it.id), at).toBe(false);
        if (day.exerciseIds.includes(it.id)) continue;
        changed++;
        if (it.standsIn!.reason === 'this one has a demo we can show you') expect(QUICK_DEPS.usable(it.slot), at).toBe(false);
      }
    });
  expect(changed).toBeGreaterThan(0);
});
