// PLAN SV5 (C): the time picked on Today is used up only once its trim is saved; the success path
// and the cases that never trim are unchanged.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { planById } from '../../../data/plans';
import { dayIdOf } from '../../../lib/plans';
import type { Session } from '../../../db/types';
import { applyNextStart, localDay, readNextStart, trimFor, writeNextStart } from '../startBudget';
import { setWorkoutTrim } from '../../../db/timeBudget';

vi.mock('../../../db/timeBudget', () => ({ setWorkoutTrim: vi.fn() }));

const plan = planById('five-day-split')!;
const day = plan.days[0]!;
const pick = (minutes: number) => ({ gymId: 'gym', planId: plan.id, dayIndex: 0, minutes, date: localDay() });
const session: Session = { id: 'session', gymId: 'gym', planId: plan.id, dayId: dayIdOf(day), startedAt: 1, imported: false };

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) });
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); });

it('a saved trim uses up the pick, with the same minutes and trim as before', async () => {
  writeNextStart(pick(20));
  vi.mocked(setWorkoutTrim).mockResolvedValueOnce(undefined as never);
  await applyNextStart(session, false);
  expect(setWorkoutTrim).toHaveBeenCalledWith('session', 20, trimFor(day, 20, 0).trim);
  expect(readNextStart()).toBeNull();
});

it('a workout with sets is left alone and the pick is used up', async () => {
  writeNextStart(pick(20));
  await applyNextStart(session, true);
  expect(setWorkoutTrim).not.toHaveBeenCalled();
  expect(readNextStart()).toBeNull();
});

it('the whole day picked trims nothing and uses up the pick', async () => {
  writeNextStart(pick(999));
  await applyNextStart(session, false);
  expect(setWorkoutTrim).not.toHaveBeenCalled();
  expect(readNextStart()).toBeNull();
});

it('a second try after a failed save applies the kept pick once', async () => {
  writeNextStart(pick(20));
  vi.mocked(setWorkoutTrim).mockRejectedValueOnce(new Error('full')).mockResolvedValueOnce(undefined as never);
  await expect(applyNextStart(session, false)).rejects.toThrow('full');
  await applyNextStart(session, false);
  expect(setWorkoutTrim).toHaveBeenCalledTimes(2);
  expect(readNextStart()).toBeNull();
});
