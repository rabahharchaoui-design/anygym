import { describe, expect, it } from 'vitest';
import { lastWorkoutByGym, needsGymCheck } from '../gymCheck';

// PLAN G1c (docs/gym-check-g1.md, G1c 3): ask again when the confirmation is more than 60 days old
// AND the last finished workout there is more than 30 days old (none counts as past it). Days are
// whole 24 hour spans of the clock (the doc's "60 days plus 1 ms"), so the answer is the same in
// every time zone and across a daylight saving change.
const DAY = 86_400_000;
// 1 Nov 2026 00:00 UTC: 60 and 30 days back cross the northern and southern daylight saving changes.
const now = Date.UTC(2026, 10, 1);
const gym = (daysAgo: number) => ({ id: 'hotel', equipmentCheckedAt: now - daysAgo * DAY });
const ask = (confirmedDaysAgo: number, workoutDaysAgo?: number) => needsGymCheck(gym(confirmedDaysAgo), 'home', now, workoutDaysAgo === undefined ? undefined : now - workoutDaysAgo * DAY);

describe('the 60/30 day re ask', () => {
  it('confirmed 59, 60 and 61 days ago, no workout there: only 61 asks', () => {
    expect(ask(59)).toBe(false);
    expect(ask(60)).toBe(false);
    expect(ask(61)).toBe(true);
  });

  it('confirmed 59, 60 and 61 days ago, last workout 31 days ago: only 61 asks', () => {
    expect(ask(59, 31)).toBe(false);
    expect(ask(60, 31)).toBe(false);
    expect(ask(61, 31)).toBe(true);
  });

  it('confirmed 59, 60 and 61 days ago, last workout 29 days ago: none asks', () => {
    expect(ask(59, 29)).toBe(false);
    expect(ask(60, 29)).toBe(false);
    expect(ask(61, 29)).toBe(false);
  });

  it('confirmed 61 days ago, last workout 29, 30 and 31 days ago: only 31 asks', () => {
    expect(ask(61, 29)).toBe(false);
    expect(ask(61, 30)).toBe(false);
    expect(ask(61, 31)).toBe(true);
  });

  it('confirmed 59 or 60 days ago, any workout age, never asks', () => {
    for (const w of [29, 30, 31, 400]) {
      expect(ask(59, w)).toBe(false);
      expect(ask(60, w)).toBe(false);
    }
  });

  it('one millisecond past each limit asks, exactly on it does not', () => {
    const at = (ms: number) => ({ id: 'hotel', equipmentCheckedAt: ms });
    expect(needsGymCheck(at(now - 60 * DAY - 1), 'home', now, now - 30 * DAY - 1)).toBe(true);
    expect(needsGymCheck(at(now - 60 * DAY), 'home', now, now - 30 * DAY - 1)).toBe(false);
    expect(needsGymCheck(at(now - 60 * DAY - 1), 'home', now, now - 30 * DAY)).toBe(false);
  });
});

describe('lastWorkoutByGym', () => {
  it('the newest finished workout per gym; one in progress or imported never counts', () => {
    const map = lastWorkoutByGym([
      { gymId: 'a', endedAt: 200, imported: false },
      { gymId: 'a', endedAt: 900, imported: false },
      { gymId: 'a', imported: false },
      { gymId: 'a', endedAt: 5000, imported: true },
      { gymId: 'b', endedAt: 300, imported: false },
      { gymId: 'c', imported: false },
    ]);
    expect([...map.entries()].sort()).toEqual([
      ['a', 900],
      ['b', 300],
    ]);
  });
});
