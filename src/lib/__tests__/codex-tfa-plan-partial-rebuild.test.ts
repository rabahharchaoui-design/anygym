import { expect, it } from 'vitest';
import type { PlanState } from '../../db/profileTypes';
import { finishPlanPosition } from '../finishPlan';
import { carryPlace } from '../plan/carry';

// SPEC 7 and 14: rebuilding an editable plan keeps the person's place in its rotation.
// audit-audit-theme-plans-and-schedule-20261130b.md, finding 1.
// Fixed in fix-bugs-1211b (lib/plan/carry.ts: a part done day already passed is not re-added to the pass).
it('keeps an advanced partial day out of the current rotation after a same-size rebuild', () => {
  const plan = { id: 'rebuilt', days: [{}, {}, {}] as never, progressionMode: 'double' as const };
  const initial: PlanState = {
    id: 'active', planId: 'original', startedAt: 1, weekIndex: 0,
    nextDayIndex: 0, doneDays: [], pendingDayIndices: [0, 1, 2],
  };
  const finished = finishPlanPosition(initial, plan, 0, { share: 0.7, complete: false });
  expect(finished).toMatchObject({ nextDayIndex: 1, doneDays: [], partial: { 0: 0.7 }, pendingDayIndices: [1, 2] });

  const rebuilt = carryPlace({ ...initial, ...finished }, plan, true, 2);
  expect(rebuilt.kept).toBe(true);
  expect(rebuilt.state.partial).toEqual({ 0: 0.7 });
  expect(rebuilt.state.pendingDayIndices).toEqual([1, 2]);

  const day2 = finishPlanPosition(rebuilt.state, plan, 1, { share: 1, complete: true });
  const day3 = finishPlanPosition(day2, plan, 2, { share: 1, complete: true });
  expect(day3).toMatchObject({ nextDayIndex: 0, pendingDayIndices: [0, 1, 2], doneDays: [], partial: {} });
});
