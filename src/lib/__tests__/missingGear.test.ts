// Dumbbells ticked with no rack given yet in this unit are not "no dumbbells here": the words say they are not set.
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { SWAP_DATA } from '../../data/patterns';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import { adaptDay } from '../adaptDay';
import { planGymSwitch } from '../gymSwitch';
import type { GymKit } from '../picker';
import type { QuickTargetId, TrainTargetId } from '../quickCards';
import { buildTarget } from '../quickTargets';
import { swapCandidates, swapLine, swapReason } from '../swap';

const kit = (equipment: EquipmentId[], unit: 'lb' | 'kg' = 'kg'): GymKit => ({ equipment, dumbbellRange: null, unit });
const NOT_SET = kit(['dumbbells', 'barbell_rack', 'flat_bench']);
const NONE = kit(['barbell_rack', 'flat_bench']);
const RACK = { min: 2, max: 40, step: 2 };
const day = [{ exerciseId: 'dumbbell-bench-press' }];
const row = { id: 'dumbbell-bench-press', seconds: false, finisher: false, finished: false, logged: false };
const quick = (gym: GymKit, t: TrainTargetId) => buildTarget({ id: t as QuickTargetId, builds: t }, { base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: 45, recent: [] }, QUICK_DEPS);

describe('a rack not set yet', () => {
  it('a plan day says so, a gym without dumbbells still has none', () => {
    expect(swapLine(adaptDay(SWAP_DATA, day, NOT_SET).swaps[0])).toBe('Swapped: dumbbells not set in kg yet');
    expect(swapLine(adaptDay(SWAP_DATA, day, kit(['dumbbells'], 'lb')).swaps[0])).toMatch(/dumbbells not set in lb yet/);
    expect(swapLine(adaptDay(SWAP_DATA, day, NONE).swaps[0])).toBe('Swapped: no dumbbells here');
  });

  it('so do the gym switch and the swap sheet', () => {
    const start = { exerciseIds: [row.id], swaps: [] };
    expect(planGymSwitch(SWAP_DATA, start, [row], NOT_SET).changes[0]).toMatchObject({ reason: 'dumbbells not set in kg yet' });
    const [best] = swapCandidates(SWAP_DATA, row.id, NOT_SET);
    expect(swapReason(SWAP_DATA, row.id, best!, NOT_SET)).toMatch(/^Dumbbells not set in kg yet · uses /);
    expect(swapReason(SWAP_DATA, row.id, best!, NONE)).toMatch(/^No dumbbells here · uses /);
  });

  it('a running workout never says "not set yet" once they are set', () => {
    const set = { ...NOT_SET, dumbbellRange: RACK };
    const reason = 'dumbbells not set in kg yet';
    expect(swapLine({ slot: 'a', current: 'b', reason }, NOT_SET)).toBe('Swapped: dumbbells not set in kg yet');
    expect(swapLine({ slot: 'a', current: 'b', reason }, set)).toBe('Swapped: dumbbells were not set in kg');
    expect(swapLine({ slot: 'a', current: 'a', noFit: true, reason }, set)).toBe('Dumbbells are set now. Open it to do it.');
    expect(swapLine({ slot: 'a', current: 'b', reason: 'no cable here' }, set)).toBe('Swapped: no cable here');
  });

  it('a running workout follows the gym as it is: off says none, another unit names that unit', () => {
    const reason = 'dumbbells not set in lb yet';
    expect(swapLine({ slot: 'a', current: 'b', reason }, NONE)).toBe('Swapped: no dumbbells here');
    expect(swapLine({ slot: 'a', current: 'a', noFit: true, reason }, NONE)).toBe('Nothing fits: no dumbbells here. Skip it.');
    expect(swapLine({ slot: 'a', current: 'b', reason }, NOT_SET)).toBe('Swapped: dumbbells not set in kg yet');
  });

  it('Quick says it on a target only the rack holds back, and on no other', () => {
    const only = quick(kit(['dumbbells']), 'full');
    expect(only).toMatchObject({ ok: false, setRack: true });
    expect(only.ok ? '' : only.words).toMatch(/^Not enough moves .+\. Dumbbells not set in kg yet\.$/);
    // A rack would not give this one a chest day either: nothing about dumbbells.
    expect(quick(kit(['dumbbells']), 'chest')).not.toHaveProperty('setRack');
    for (const gym of [kit([]), kit(['treadmill'])]) {
      const r = quick(gym, 'full');
      expect(r.ok ? '' : r.words).not.toMatch(/not set/);
      expect(r).not.toHaveProperty('setRack');
    }
    expect(quick({ equipment: [...EQUIPMENT_IDS], dumbbellRange: RACK, unit: 'kg' }, 'full').ok).toBe(true);
  });
});
