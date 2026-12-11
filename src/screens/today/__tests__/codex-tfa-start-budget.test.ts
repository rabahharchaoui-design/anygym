import { afterEach, expect, it, vi } from 'vitest';
import { planById } from '../../../data/plans';
import { dayIdOf } from '../../../lib/plans';
import type { Session } from '../../../db/types';
import { applyNextStart, localDay, readNextStart, trimFor, writeNextStart } from '../startBudget';
import { setWorkoutTrim } from '../../../db/timeBudget';

vi.mock('../../../db/timeBudget', () => ({ setWorkoutTrim: vi.fn() }));

afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); });

// SPEC 2 and 7.4; audit-audit-screen-today-20261129.md finding 1 (fixed in PLAN SV5 C).
it('keeps the selected time available when applying the trim cannot commit', async () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const plan = planById('five-day-split')!;
  const day = plan.days[0]!;
  const pick = { gymId: 'gym', planId: plan.id, dayIndex: 0, minutes: 20, date: localDay() };
  const session: Session = { id: 'session', gymId: pick.gymId, planId: plan.id, dayId: dayIdOf(day), startedAt: 1, imported: false };
  expect(trimFor(day, pick.minutes, 0).trim).toBeTruthy();
  writeNextStart(pick);
  vi.mocked(setWorkoutTrim).mockRejectedValueOnce(new Error('injected trim write failure'));
  await expect(applyNextStart(session, false)).rejects.toThrow('injected trim write failure');
  expect(setWorkoutTrim).toHaveBeenCalledOnce();
  expect(readNextStart(), 'the choice remains available after the failed write').toEqual(pick);
});
