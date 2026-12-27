import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { exportBackup, PhoneInUseError, restoreReplace } from '../backup';
import { ensureFirstGym } from '../bootstrap';
import { setGymUnit } from '../equipment';
import { needsIntake, saveIntake } from '../intake';
import { makeGym } from '../gyms';
import { AnyGymDB } from '../schema';
import { isUntouched } from '../untouched';

// Issue 21: a restore from the welcome screen replaces the gym the first start made, and nothing else ever.

let phone: AnyGymDB;
let old: AnyGymDB;
let n = 0;
beforeEach(async () => {
  phone = new AnyGymDB(`welcome-21-new-${++n}`);
  old = new AnyGymDB(`welcome-21-old-${n}`);
  await ensureFirstGym(phone);
});
afterEach(async () => {
  await phone.delete();
  await old.delete();
});

const run = { id: 'r1', startedAt: 1, endedAt: 2, type: 'easy', movingSec: 1, elapsedSec: 1, distanceM: 0, points: [], gaps: [], splits: [] };

async function oldBackup() {
  const gym = makeGym({ name: 'My Gym', type: 'full', unit: 'kg', isActive: true }, 5);
  await old.gyms.add(gym);
  await old.sessions.add({ id: 's1', gymId: gym.id, startedAt: 10, endedAt: 20, imported: false, exerciseIds: [] });
  return { gym, backup: await exportBackup(old, 100, null as never) };
}

it('a phone is untouched with no gym or only the first start\'s own gym', async () => {
  expect(await isUntouched(phone)).toBe(true);
  expect(await isUntouched(old)).toBe(true);
});

it('any change to the gym, a second gym, answers or a run make it touched', async () => {
  const gym = (await phone.gyms.toArray())[0]!;
  await setGymUnit(gym.id, 'kg', phone);
  expect(await isUntouched(phone)).toBe(false);
  await phone.gyms.put(gym);
  expect(await isUntouched(phone)).toBe(true);
  await phone.gyms.put({ ...gym, name: 'Club' });
  expect(await isUntouched(phone)).toBe(false);
  await phone.gyms.put(gym);
  await phone.gyms.add(makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb' }));
  expect(await isUntouched(phone)).toBe(false);
  await phone.gyms.clear();
  await phone.runs.add(run as never);
  expect(await isUntouched(phone)).toBe(false);
  await phone.runs.clear();
  await saveIntake({ goal: 'muscle' } as never, phone);
  expect(await isUntouched(phone)).toBe(false);
});

it('restores onto a new phone: exactly the gyms of the backup, one active, the questions answered', async () => {
  const { gym, backup } = await oldBackup();
  expect(await needsIntake(phone)).toBe(true);
  expect(await restoreReplace(backup, phone, null as never, { newPhoneOnly: true })).toMatchObject({ workouts: 1 });
  expect(await phone.gyms.toArray()).toEqual([gym]);
  expect(await phone.sessions.count()).toBe(1);
  expect(await needsIntake(phone)).toBe(false);
});

it('refuses, changing nothing, when the phone got something on it in the meantime', async () => {
  const { backup } = await oldBackup();
  await phone.runs.add(run as never);
  const before = await phone.gyms.toArray();
  await expect(restoreReplace(backup, phone, null as never, { newPhoneOnly: true })).rejects.toBeInstanceOf(PhoneInUseError);
  expect(await phone.gyms.toArray()).toEqual(before);
  expect(await phone.runs.count()).toBe(1);
  expect(await phone.sessions.count()).toBe(0);
});
