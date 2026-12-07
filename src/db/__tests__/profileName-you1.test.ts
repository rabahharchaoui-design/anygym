// PLAN YOU1: the Name row saves at once: trimmed, at most 24 characters, empty clears it, and the
// intake's copy follows.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { setProfileName } from '../profileName';

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-name-you1-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

describe('setProfileName', () => {
  it('a phone with no profile yet: makes one with the name', async () => {
    await setProfileName('  Mira  ', db, 7);
    expect(await db.profile.toArray()).toEqual([{ id: 'me', createdAt: 7, defaultUnit: 'lb', name: 'Mira' }]);
  });
  it('trims, collapses spaces and keeps 24 characters', async () => {
    await setProfileName('  Mira    Okafor ', db);
    expect((await db.profile.get('me'))?.name).toBe('Mira Okafor');
    await setProfileName('Aleksandr-Konstantin-Vladimirovich', db);
    expect((await db.profile.get('me'))?.name).toBe('Aleksandr-Konstantin-Vla');
  });
  it('empty clears the name, from the profile and the intake answers; everything else stays', async () => {
    await db.profile.add({ id: 'me', name: 'Mira', defaultUnit: 'kg', createdAt: 1, intakeDoneAt: 2, intake: { name: 'Mira', goal: 'muscle' } as never });
    await setProfileName('   ', db);
    const p = await db.profile.get('me');
    expect(p).toEqual({ id: 'me', defaultUnit: 'kg', createdAt: 1, intakeDoneAt: 2, intake: { goal: 'muscle' } });
  });
  it('a new name reaches the intake answers too', async () => {
    await db.profile.add({ id: 'me', defaultUnit: 'kg', createdAt: 1, intake: { goal: 'muscle' } as never });
    await setProfileName('Mira', db);
    expect((await db.profile.get('me'))?.intake).toEqual({ goal: 'muscle', name: 'Mira' });
  });
});
