// PLAN SV5 (C, review): once the workout says it could not be shortened, the kept pick is used up,
// so a later Start that day never shortens on its own. Other notices leave it alone.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { localDay, NOT_SHORTENED, readNextStart, writeNextStart } from '../../today/startBudget';
import { startNoticeShown } from '../useStartNotice';

const pick = { gymId: 'gym', planId: 'five-day-split', dayIndex: 0, minutes: 20, date: localDay() };

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

it('"Could not shorten this workout." uses up the kept pick', () => {
  writeNextStart(pick);
  startNoticeShown(NOT_SHORTENED);
  expect(readNextStart()).toBeNull();
});

it('another notice keeps the pick', () => {
  writeNextStart(pick);
  startNoticeShown('Something else');
  expect(readNextStart()).toEqual(pick);
});
