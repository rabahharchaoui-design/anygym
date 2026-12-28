import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { parseBackup, serializeBackup, type Backup } from '../../lib/backup';
import { exportBackup, PhoneInUseError, restoreMerge, restoreReplace } from '../backup';
import { ensureFirstGym } from '../bootstrap';
import { setGymUnit } from '../equipment';
import { bodyPref } from '../../lib/bodyPref';
import { clearIntakeDraft, gymWasRestored, keptGym, INTAKE_DRAFT_KEY, intakeToResume, needsIntake, saveIntake, writeIntakeDraft } from '../intake';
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
  vi.unstubAllGlobals();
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

function fakeLocalStorage() {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  return m;
}
const units = (body: 'male' | 'female') => ({ weight: 'lb', distance: 'mi', measure: 'in', body }) as const;
const profile = (body: 'male' | 'female') => ({ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { units: units(body) } }) as const;

it('a profile only backup: the restore itself drops the open draft, so an app killed right after never asks again', async () => {
  const ls = fakeLocalStorage();
  await writeIntakeDraft('{"step":"goal","answers":{}}', phone);
  await old.gyms.add(makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 5));
  await old.profile.add(profile('male') as never);
  await restoreReplace(await exportBackup(old, 100, null as never), phone, null as never, { newPhoneOnly: true });
  // Nothing else ran: this is what the next launch finds.
  expect(ls.has(INTAKE_DRAFT_KEY)).toBe(false);
  expect(await phone.kv.get(INTAKE_DRAFT_KEY)).toBeUndefined();
  expect(await intakeToResume(phone)).toBe(false);
  expect(await needsIntake(phone)).toBe(false);
});

it('a restore that fails keeps the open draft', async () => {
  const ls = fakeLocalStorage();
  await writeIntakeDraft('draft', phone);
  const { backup } = await oldBackup();
  // It fails at the very end, once the draft's localStorage copy is gone (as a commit that fails would).
  const remove = localStorage.removeItem.bind(localStorage);
  const spy = vi.spyOn(localStorage, 'removeItem').mockImplementation((k) => {
    remove(k);
    Dexie.currentTransaction!.abort();
  });
  await expect(restoreReplace(backup, phone, null as never, { newPhoneOnly: true })).rejects.toThrow();
  expect(spy).toHaveBeenCalled();
  expect(ls.get(INTAKE_DRAFT_KEY)).toBe('draft');
  expect((await phone.kv.get(INTAKE_DRAFT_KEY))?.value).toBe('draft');
  expect(await phone.sessions.count()).toBe(0);
});

it('a gym restored without answers is never written by the questions, and the profile follows it; the mark goes when they are over', async () => {
  const gym = { ...makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 5), stackStep: 10 };
  await old.gyms.add(gym);
  await restoreReplace(await exportBackup(old, 100, null as never), phone, null as never, { newPhoneOnly: true });
  expect(await needsIntake(phone)).toBe(true);
  expect(await gymWasRestored(phone)).toBe(true);
  expect(await keptGym(phone)).toEqual(gym);
  const p = await saveIntake({ units: { ...units('male'), weight: 'kg' }, place: 'home', equipment: [] }, phone, 9, { keepGym: await gymWasRestored(phone) });
  // The gym is in lb with everything on, and does not say its place: so do the profile and its answers.
  expect(p).toMatchObject({ defaultUnit: 'lb', intakeDoneAt: 9, intake: { units: { weight: 'lb', body: 'male' }, equipment: gym.equipment } });
  expect(p.intake).not.toHaveProperty('place');
  expect(p.intake).not.toHaveProperty('gymKept');
  expect(await phone.gyms.toArray()).toEqual([gym]);
  await clearIntakeDraft(phone);
  expect(await gymWasRestored(phone)).toBe(false);
  expect(await keptGym(phone)).toBeUndefined();
});

it('the body: Replace takes the backup\'s, Merge keeps the one picked here, a backup carries the one picked here', async () => {
  fakeLocalStorage();
  await old.gyms.add(makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 5));
  await old.profile.add(profile('female') as never);
  bodyPref.set('female');
  const female = await exportBackup(old, 100, null as never);
  bodyPref.set('male');
  await restoreReplace(female, phone, null as never);
  expect(bodyPref.get()).toBe('female');
  bodyPref.set('male');
  await phone.profile.clear();
  await restoreMerge(female, phone, null as never);
  expect(bodyPref.get()).toBe('male');
  // Changed with the toggle in You: only the phone knew it. The file says what the phone shows.
  expect((await exportBackup(phone, 100, null as never)).tables.profile[0]!.intake!.units!.body).toBe('male');
  expect((await phone.profile.toArray())[0]!.intake!.units!.body).toBe('female');
});

/** The file as it is written and read back. */
const throughFile = (b: Backup): Backup => {
  const r = parseBackup(serializeBackup(b));
  if (!r.ok) throw new Error(r.error);
  return r.backup;
};
const withGym = () => old.gyms.add(makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 5));

it.each([
  ['a profile from before the questions', { id: 'me', defaultUnit: 'lb', createdAt: 1 }],
  ['a profile whose answers have no units', { id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle' } }],
])('the body picked on a phone with %s comes back, and the row is carried as it is', async (_, row) => {
  fakeLocalStorage();
  await withGym();
  await old.profile.add(row as never);
  bodyPref.set('female');
  const file = await exportBackup(old, 100, null as never);
  expect(file.muscleBody).toBe('female');
  expect(file.tables.profile).toEqual([row]);
  expect(await old.profile.toArray()).toEqual([row]);
  bodyPref.set('male');
  await restoreReplace(throughFile(file), phone, null as never);
  expect(bodyPref.get()).toBe('female');
  expect(await phone.profile.toArray()).toEqual([row]);
});

it('nothing is added to the file when the profile can say the body', async () => {
  fakeLocalStorage();
  await withGym();
  await old.profile.add(profile('female') as never);
  bodyPref.set('female');
  expect(await exportBackup(old, 100, null as never)).not.toHaveProperty('muscleBody');
});

it.each(['alien', 7, null, { x: 1 }])('a body the app does not know (%j) is ignored: the restore works and the phone keeps its own', async (body) => {
  fakeLocalStorage();
  await withGym();
  await old.profile.add(profile('male') as never);
  const file = JSON.parse(serializeBackup(await exportBackup(old, 100, null as never)));
  file.tables.profile[0].intake.units.body = body;
  file.muscleBody = body;
  bodyPref.set('female');
  const read = throughFile(file);
  expect(read).not.toHaveProperty('muscleBody');
  await restoreReplace(read, phone, null as never);
  expect(await phone.profile.count()).toBe(1);
  expect(bodyPref.get()).toBe('female');
});
