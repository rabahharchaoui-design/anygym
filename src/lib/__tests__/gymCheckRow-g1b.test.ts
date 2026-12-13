import { describe, expect, it } from 'vitest';
import { checkRowWords, parseCheckLater, showsCheckRow } from '../gymCheckRow';
import { startedFromLine } from '../gymPresets';

// PLAN G1b: Today's "Check what <gym> has" row. Only an unconfirmed active gym, never in a workout,
// and "Not now" hides it until the next local day.
const NEVER = { id: 'g1' };
const CONFIRMED = { id: 'g1', equipmentCheckedAt: 1 };
const today = '2026-12-12';

describe('showsCheckRow', () => {
  it('shows for a gym never confirmed; never for a confirmed one, however old', () => {
    expect(showsCheckRow(NEVER, { inWorkout: false, later: null, today })).toBe(true);
    expect(showsCheckRow(CONFIRMED, { inWorkout: false, later: null, today })).toBe(false);
    expect(showsCheckRow({ id: 'g1', equipmentCheckedAt: 0 }, { inWorkout: false, later: null, today })).toBe(false);
  });

  it('never during a workout, and not before the gym is known', () => {
    expect(showsCheckRow(NEVER, { inWorkout: true, later: null, today })).toBe(false);
    expect(showsCheckRow(undefined, { inWorkout: false, later: null, today })).toBe(false);
  });

  it('Not now hides it for that gym until the next day only', () => {
    const later = { gymId: 'g1', day: today };
    expect(showsCheckRow(NEVER, { inWorkout: false, later, today })).toBe(false);
    expect(showsCheckRow(NEVER, { inWorkout: false, later, today: '2026-12-13' })).toBe(true);
    // Another gym's Not now does not hide this one.
    expect(showsCheckRow({ id: 'g2' }, { inWorkout: false, later, today })).toBe(true);
  });

  it('reads a stored Not now back, and ignores anything broken', () => {
    expect(parseCheckLater(JSON.stringify({ gymId: 'g1', day: today }))).toEqual({ gymId: 'g1', day: today });
    for (const bad of [null, '', 'nope', '{}', '[]', '{"gymId":1,"day":"x"}', 'null']) expect(parseCheckLater(bad), String(bad)).toBeNull();
  });

  it('says the gym by name', () => {
    expect(checkRowWords('My Gym')).toBe('Check what My Gym has');
  });
});

describe('startedFromLine', () => {
  it('says the kind was a starting point when it pre-ticks a typical list; nothing for kinds that start empty', () => {
    expect(startedFromLine('hotel')).toBe("Started from a typical hotel gym. Tap anything it doesn't have.");
    expect(startedFromLine('full')).toBe("Started from a typical full gym. Tap anything it doesn't have.");
    for (const id of ['home', 'outdoors', 'none'] as const) expect(startedFromLine(id)).toBeNull();
  });
});
