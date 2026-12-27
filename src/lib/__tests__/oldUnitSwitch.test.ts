import { describe, expect, it } from 'vitest';
import { makeGym } from '../../db/gyms';
import type { Gym, Session, WorkoutSet } from '../../db/types';
import { wasSwitchedAfterCheck } from '../oldUnitSwitch';

const T = 1000;
/** Confirmed in lb, then switched by the old code: the kg preset, still confirmed. */
const gym: Gym = { ...makeGym({ name: 'G', type: 'full', unit: 'kg' }, 1), id: 'g', equipmentCheckedAt: T };
const session = (p: Partial<Session> = {}): Session => ({ id: 's', gymId: 'g', startedAt: T + 1, endedAt: T + 2, imported: false, ...p }) as Session;
const set = (p: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: 'a', sessionId: 's', exerciseId: 'x', order: 0, kind: 'work', uncertain: false, load: { kind: 'dumbbell_each', unit: 'lb', total: 50 }, ...p }) as WorkoutSet;

describe('wasSwitchedAfterCheck', () => {
  it('a workout in the other unit after the confirmation proves the units changed since', () => {
    expect(wasSwitchedAfterCheck(gym, [session()], [set()])).toBe(true);
  });

  it.each<[string, Gym, Session, WorkoutSet]>([
    ['logged before the confirmation', gym, session({ startedAt: T - 1 }), set()],
    ['logged in the gym’s own unit', gym, session(), set({ load: { kind: 'dumbbell_each', unit: 'kg', total: 40 } as never })],
    ['an imported workout', gym, session({ imported: true }), set()],
    ['a set lifted at another gym', gym, session(), set({ gymId: 'other' })],
    ['just you', gym, session(), set({ load: { kind: 'bodyweight', unit: 'lb', total: 0 } as never })],
    ['a rack that is not the preset', { ...gym, dumbbellRange: { min: 2, max: 24, step: 2 } }, session(), set()],
    ['never confirmed (Today asks already)', { ...gym, equipmentCheckedAt: undefined }, session(), set()],
    ['switched the new way, which keeps the rack', { ...gym, otherUnit: { ...gym, unit: 'lb' } }, session(), set()],
  ])('proves nothing: %s', (_what, g, s, x) => {
    expect(wasSwitchedAfterCheck(g, [s], [x])).toBe(false);
  });
});
