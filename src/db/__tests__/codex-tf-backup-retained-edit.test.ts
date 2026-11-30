import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { exportBackup, restoreReplace } from '../backup';
import { pendingMutations, retryMutations, saveMutation } from '../mutations';
import { logSet, startWorkout } from '../workouts';
import { parseBackup, serializeBackup, TABLE_NAMES } from '../../lib/backup';
import { stackLoad } from '../../lib/load';

let db: AnyGymDB;
let sequence = 0;
beforeEach(async () => {
  db = new AnyGymDB(`tf-sv4-backup-${sequence++}`);
  await db.open();
});
afterEach(async () => { await db.delete(); });

// SPEC 9.1–9.2 and PLAN SV4; saving audit item 6 and weights audit item 7.
// A correction retained before the table snapshot must survive export and restore.
it.fails('restores a retained rep and weight correction that arrives during export', async () => {
  const gym = makeGym({ name: 'Test gym', type: 'full', unit: 'kg', isActive: true }, 1);
  await db.gyms.add(gym);
  const session = await startWorkout(gym.id, db, 1000);
  const original = await logSet({ id: 'edited', sessionId: session.id, exerciseId: 'lat-pulldown', reps: 10, load: stackLoad(50, 'kg') }, db);
  const correction = { kind: 'edit' as const, setId: original.id, change: { reps: 19, load: stackLoad(60, 'kg', 1.25) } };
  const transaction = db.transaction.bind(db);
  const run = transaction as (...args: unknown[]) => Promise<unknown>;
  let intercepted = false;
  db.transaction = (async (...args: unknown[]) => {
    if (!intercepted && args[0] === 'r') {
      intercepted = true;
      const put = db.journal.put;
      db.journal.put = (() => Promise.reject(new Error('journal unavailable'))) as unknown as typeof put;
      try {
        await expect(saveMutation(session.id, 'lat-pulldown', correction, db, 2000, null)).rejects.toThrow('journal unavailable');
      } finally { db.journal.put = put; }
      expect((await pendingMutations(session.id, db, null)).map((e) => e.mutation)).toEqual([correction]);
      // This later commit establishes that the backup snapshot is after the retained edit.
      await logSet({ id: 'later', sessionId: session.id, exerciseId: 'lat-pulldown', reps: 7, load: stackLoad(20, 'kg') }, db);
    }
    return run(...args);
  }) as typeof db.transaction;
  let backup;
  try { backup = await exportBackup(db, 3000, null); }
  finally { db.transaction = transaction; }
  expect(intercepted).toBe(true);
  expect(backup.tables.sets.map((s) => s.id)).toContain('later');
  const parsed = parseBackup(serializeBackup(backup));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error('Exported backup failed validation');

  // Wipe the phone, including its durable fallback, before importing the exported file.
  for (const table of TABLE_NAMES) await db.table(table).clear();
  await db.kv.clear();
  db.close();
  db = new AnyGymDB(db.name);
  await db.open();
  await restoreReplace(parsed.backup, db, null);
  const restored = await pendingMutations(session.id, db, null);
  expect(restored.map((e) => e.mutation)).toEqual([correction]);
  expect(await retryMutations(session.id, db, null)).toBe(true);
  expect(await db.sets.get(original.id)).toEqual({ ...original, ...correction.change });
  expect(await db.sets.count()).toBe(2);
});
