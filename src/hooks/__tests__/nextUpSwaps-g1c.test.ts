// PLAN G1c (docs/gym-check-g1.md, G1c 4): Today's "Next up" says what this gym swaps through the
// switch preview's own function, and it always agrees with what Start begins.
import { describe, expect, it } from 'vitest';
import { PLANS } from '../../data/plans';
import { SWAP_DATA } from '../../data/patterns';
import { makeGym } from '../../db/gyms';
import { adaptedPlanDay } from '../../db/planAdapt';
import { EQUIPMENT_IDS, type EquipmentId, type Gym, type GymType } from '../../db/types';
import { planGymSwitch } from '../../lib/gymSwitch';
import { dayWorkout } from '../../lib/planWorkout';
import { nextUpSwaps, swapSummary } from '../useNextUpSwaps';

const gymOf = (type: GymType, equipment?: readonly EquipmentId[]): Gym => {
  const g = makeGym({ name: type, type, unit: 'lb' }, 1000);
  return equipment ? { ...g, equipment: [...equipment] } : g;
};
const FULL = gymOf('full', EQUIPMENT_IDS);
const GYMS: Gym[] = [gymOf('hotel'), gymOf('home'), gymOf('none'), gymOf('full', EQUIPMENT_IDS.filter((e) => e !== 'barbell_rack' && e !== 'cable_station'))];

describe('nextUpSwaps', () => {
  it('at a gym with everything nothing is swapped', () => {
    for (const plan of PLANS) for (let d = 0; d < plan.days.length; d++) expect(nextUpSwaps({ plan, dayIndex: d, weekIndex: 0, gym: FULL, always: {} })).toEqual([]);
  });

  it('every plan day at every kind of gym: the swaps are exactly the ones Start makes, and the switch preview shows', () => {
    let swaps = 0;
    for (const plan of PLANS)
      for (let d = 0; d < plan.days.length; d++)
        for (const gym of GYMS) {
          const changes = nextUpSwaps({ plan, dayIndex: d, weekIndex: 0, gym, always: {} });
          expect(changes, `${plan.id} day ${d + 1} at ${gym.name}: sure`).not.toBeNull();
          const started = adaptedPlanDay(plan, d, 0, gym, {}, undefined);
          // Start's swaps, as the preview words them.
          const fromStart = started.swaps.map((s) => (s.noFit ? { kind: 'noFit', id: s.slot } : { kind: 'swap', from: s.slot, to: s.current }));
          expect(changes!.map((c) => (c.kind === 'swap' ? { kind: c.kind, from: c.from, to: c.to } : c.kind === 'noFit' ? { kind: c.kind, id: c.id } : c))).toEqual(fromStart);
          // And the very function the preview runs, on the plan day as written, gives the same list.
          const entries = dayWorkout(plan, d, 0).filter((e, i, all) => all.findIndex((x) => x.exerciseId === e.exerciseId) === i);
          const preview = planGymSwitch(SWAP_DATA, { exerciseIds: entries.map((e) => e.exerciseId), swaps: [] }, entries.map((e) => ({ id: e.exerciseId, seconds: e.seconds !== undefined, finisher: !!e.finisher, finished: false, logged: false })), gym);
          expect(changes).toEqual(preview.changes);
          swaps += changes!.length;
        }
    expect(swaps, 'some gyms do swap something').toBeGreaterThan(0);
  });
});

describe('swapSummary: Today shows one swap, then "and N more" (Dec 14)', () => {
  const l = (n: number) => ({ title: `A${n} → B${n}`, line: 'Swapped: no cable here' });
  it('nothing to say: null', () => {
    expect(swapSummary(null)).toBeNull();
    expect(swapSummary(undefined)).toBeNull();
    expect(swapSummary([])).toBeNull();
  });
  it('one swap: shown as it is, no count', () => {
    expect(swapSummary([l(1)])).toEqual({ first: l(1), more: null });
  });
  it('several: the first one, and the count of the rest from the same list', () => {
    expect(swapSummary([l(1), l(2)])).toEqual({ first: l(1), more: 'and 1 more' });
    expect(swapSummary([l(1), l(2), l(3)])).toEqual({ first: l(1), more: 'and 2 more' });
  });
});
