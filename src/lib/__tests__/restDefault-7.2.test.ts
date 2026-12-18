// PLAN 7.2: You → Rest timer default. One rule: the default replaces only the app's built in 90 s,
// never a rest the plan, Quick, the coach or the person gave.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../../db/schema';
import { setRestDefault } from '../../db/restDefault';
import { getProfile } from '../../db/intake';
import { RECORD_CHECKS } from '../backupChecks';
import { quickEntry, type WorkoutEntry } from '../planWorkout';
import { planRestFor, restClock, restDefaultOf, validRestDefault, withRestDefault, REST_DEFAULT_SEC } from '../restDefault';

const row = (patch: Partial<WorkoutEntry> = {}): WorkoutEntry => ({ exerciseId: 'x', name: 'X', block: 0, kind: 'single', warmup: false, pairIndex: 0, pairSize: 1, sets: 3, restSec: 90, setsText: '', line: '', amount: '', ...patch });

let db: AnyGymDB | null = null;
let n = 0;
afterEach(async () => {
  await db?.delete();
  db = null;
});

describe('rest default choices', () => {
  it('offers 30 s to 5 min in 30 s steps and falls back to 90 s', () => {
    expect(REST_DEFAULT_SEC).toBe(90);
    expect([30, 60, 90, 120, 150, 180, 210, 240, 270, 300].every(validRestDefault)).toBe(true);
    for (const bad of [0, 15, 45, 330, 90.5, '90', null, undefined, NaN]) expect(validRestDefault(bad)).toBe(false);
    expect(restDefaultOf(undefined)).toBe(90);
    expect(restDefaultOf(45)).toBe(90);
    expect(restDefaultOf(150)).toBe(150);
    expect(restClock(90)).toBe('1:30');
    expect(restClock(300)).toBe('5:00');
    expect(restClock(30)).toBe('0:30');
  });
});

describe('where the default applies', () => {
  it('replaces the built in rest of a row nobody gave a rest', () => {
    expect(withRestDefault(row(), 150).restSec).toBe(150);
    // An exercise added by hand to a Quick workout with no suggested rest.
    expect(withRestDefault(quickEntry('a', 'A', 'barbell', 0), 60).restSec).toBe(60);
  });

  it('never replaces a stated rest, a row with no rest, or a finisher', () => {
    expect(withRestDefault(row({ statedRest: 90 }), 150).restSec).toBe(90);
    expect(withRestDefault(row({ restSec: 120, statedRest: 120 }), 60).restSec).toBe(120);
    expect(withRestDefault(quickEntry('a', 'A', 'barbell', 0, 75), 150).restSec).toBe(75);
    expect(withRestDefault(row({ restSec: 0 }), 150).restSec).toBe(0);
    expect(withRestDefault(row({ restSec: 0, finisher: true }), 150).restSec).toBe(0);
  });

  it('the plan, then the coach, then the default', () => {
    expect(planRestFor(undefined, 120)).toBeUndefined();
    expect(planRestFor(withRestDefault(row({ restSec: 45, statedRest: 45 }), 150), 120)).toBe(45);
    expect(planRestFor(withRestDefault(row(), 150), 120)).toBe(120);
    expect(planRestFor(withRestDefault(row(), 150), null)).toBe(150);
    expect(planRestFor(withRestDefault(row({ warmup: true }), 150), 120)).toBe(150);
  });
});

describe('saving the default', () => {
  it('saves on the profile, rejects a value it does not offer, and a backup accepts only valid ones', async () => {
    db = new AnyGymDB(`rd-${++n}`);
    await setRestDefault(120, db);
    expect((await getProfile(db))?.restDefaultSec).toBe(120);
    await expect(setRestDefault(45, db)).rejects.toThrow();
    expect((await getProfile(db))?.restDefaultSec).toBe(120);
    const p = (await getProfile(db))!;
    expect(RECORD_CHECKS.profile(p)).toBe(true);
    expect(RECORD_CHECKS.profile({ ...p, restDefaultSec: 7 })).toBe(false);
    expect(RECORD_CHECKS.profile({ ...p, restDefaultSec: undefined })).toBe(true);
  });
});
