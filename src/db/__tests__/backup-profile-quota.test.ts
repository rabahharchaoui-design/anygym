import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { recordBackup, snoozeBackupReminder } from '../backup';

// Open bug Dec 10 (Grok pwa 1210-1801, R10): Back up and Not now free the picture caches on a full
// phone and try once more, like every other save.
let db: AnyGymDB;
let full: boolean;
let attempts: number;
beforeEach(async () => {
  db = new AnyGymDB(`backup-quota-${crypto.randomUUID()}`);
  await db.open();
  full = true;
  attempts = 0;
  vi.stubGlobal('caches', {
    delete: vi.fn(async (name: string) => {
      if (name === 'exercise-photos') full = false;
      return name === 'exercise-photos';
    }),
  });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

const quota = () => {
  attempts++;
  if (full) throw new DOMException('Synthetic phone storage full', 'QuotaExceededError');
};

it.each(['with a profile', 'with no profile yet'] as const)('recordBackup frees room and saves the date %s', async (kind) => {
  if (kind === 'with a profile') await db.profile.add({ id: 'me', defaultUnit: 'lb', createdAt: 1 });
  const hook = kind === 'with a profile' ? db.profile.hook('updating') : db.profile.hook('creating');
  hook.subscribe(quota);
  try {
    await recordBackup(['s1'], db, 5000);
  } finally {
    hook.unsubscribe(quota);
  }
  expect(attempts).toBe(2);
  expect(caches.delete).toHaveBeenCalledWith('exercise-photos');
  expect(await db.profile.get('me')).toMatchObject({ lastBackupAt: 5000, backedUpSessionIds: ['s1'] });
});

it('Not now frees room and saves the snooze', async () => {
  await db.profile.add({ id: 'me', defaultUnit: 'lb', createdAt: 1 });
  db.profile.hook('updating').subscribe(quota);
  try {
    await snoozeBackupReminder(9000, db, 5000);
  } finally {
    db.profile.hook('updating').unsubscribe(quota);
  }
  expect(attempts).toBe(2);
  expect(await db.profile.get('me')).toMatchObject({ backupSnoozeUntil: 9000 });
});

it('still full after freeing: the save fails (the caller says so)', async () => {
  await db.profile.add({ id: 'me', defaultUnit: 'lb', createdAt: 1 });
  const always = () => {
    attempts++;
    throw new DOMException('Synthetic phone storage full', 'QuotaExceededError');
  };
  db.profile.hook('updating').subscribe(always);
  try {
    await expect(snoozeBackupReminder(9000, db, 5000)).rejects.toBeTruthy();
  } finally {
    db.profile.hook('updating').unsubscribe(always);
  }
  expect(attempts).toBe(2);
  expect((await db.profile.get('me'))?.backupSnoozeUntil).toBeUndefined();
});
