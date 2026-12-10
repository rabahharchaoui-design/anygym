// PLAN Q3b: Quick's time chip is preset to the one last used, kept beside the rotation memory on the
// profile (profile.quickIdeas.minutes: additive, not indexed, no schema bump).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { readRotation, recordQuickMinutes, recordShown } from '../quick';
import { RECORD_CHECKS } from '../../lib/backup';
import { lastChip } from '../../lib/quick';

let db: AnyGymDB;
let name: string;
beforeEach(async () => {
  name = `quick-q3b-${Math.random()}`;
  db = new AnyGymDB(name);
  await db.open();
});
afterEach(async () => {
  db.close();
  await new AnyGymDB(name).delete();
});

const profile = { id: 'me', defaultUnit: 'lb' as const, createdAt: 1, intake: { goals: ['muscle'], minutes: 45 } };

describe('the last used Quick time', () => {
  it('the chip opens on the last used minutes, else the intake chip, else 30', () => {
    expect(lastChip(15, 45)).toBe(15);
    expect(lastChip(60, undefined)).toBe(60);
    expect(lastChip(undefined, 45)).toBe(45);
    expect(lastChip(undefined, 53)).toBe(60);
    expect(lastChip(undefined, undefined)).toBe(30);
    // A stored value that is not a chip (an older or hand edited backup) still lands on a chip.
    expect(lastChip(20, 45)).toBe(15);
    expect(lastChip(Number.NaN, 45)).toBe(45);
  });

  it('is kept on the profile, survives the rotation memory and is a valid backup record', async () => {
    await db.profile.put(profile as never);
    await recordQuickMinutes(15, db);
    expect((await db.profile.get('me'))?.quickIdeas?.minutes).toBe(15);
    // Recording the cards shown keeps the minutes.
    await recordShown(['plan'], db, { prev: [], at: 5 });
    expect((await db.profile.get('me'))?.quickIdeas).toMatchObject({ minutes: 15, shown: ['plan'] });
    expect((await readRotation(5, db)).lastShown).toEqual([]);
    await recordQuickMinutes(60, db);
    const p = await db.profile.get('me');
    expect(p?.quickIdeas).toMatchObject({ minutes: 60, shown: ['plan'], prev: [], at: 5 });
    expect(RECORD_CHECKS.profile(p)).toBe(true);
  });

  it('no profile yet: nothing is remembered and nothing fails', async () => {
    await recordQuickMinutes(15, db);
    expect(await db.profile.count()).toBe(0);
  });
});
