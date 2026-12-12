// PLAN G1c (docs/gym-check-g1.md, G1c 3): the last workout at a gym is derived from the saved
// workouts on every read, never stored, so the re ask follows the data through Finish, its Undo, a
// deleted workout, an import and a restore.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { lastWorkoutAt, lastWorkouts } from '../gymCheck';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { needsGymCheck, RECHECK_AFTER_MS } from '../../lib/gymCheck';
import { finishWorkout, logSet, reopenWorkout, startWorkout } from '../workouts';
import type { Load } from '../types';

const DAY = 86_400_000;
let db: AnyGymDB;
let n = 0;
/** The two gyms the workouts are at (a backup refuses workouts at a gym it does not hold). */
const seedGyms = (to: AnyGymDB) =>
  to.gyms.bulkAdd([
    { ...makeGym({ name: 'Home', type: 'full', unit: 'lb', isActive: true }, 1000), id: 'home' },
    { ...makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb', isActive: false }, 1000), id: 'hotel' },
  ]);
beforeEach(async () => {
  db = new AnyGymDB(`anygym-gymcheck-g1c-${n++}`);
  await db.open();
  await seedGyms(db);
});
afterEach(async () => {
  await db.delete();
});

const bar: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [] };
let k = 0;
/** A finished workout at `gymId`, started at `at`, ended a minute later. */
async function trained(gymId: string, at: number, finish = true) {
  const s = await startWorkout(gymId, db, at);
  await logSet({ id: `g1c-set${++k}`, sessionId: s.id, exerciseId: 'barbell-back-squat', reps: 5, load: bar, kind: 'work' }, db);
  if (finish) await finishWorkout(s.id, db, at + 60_000);
  return s;
}
/** Both reads agree: the one for the sheet (every gym) and the one for a single gym. */
async function last(gymId: string) {
  const one = await lastWorkoutAt(gymId, db);
  expect((await lastWorkouts(db)).get(gymId)).toBe(one);
  return one;
}
const now = 1_800_000_000_000;
const oldGym = { id: 'hotel', equipmentCheckedAt: now - RECHECK_AFTER_MS - 1 };
const asks = async () => needsGymCheck(oldGym, 'home', now, await last('hotel'));

describe('the last workout at a gym, derived', () => {
  it('after Finish it is that workout; a workout still going does not count', async () => {
    expect(await last('hotel')).toBeUndefined();
    const going = await trained('hotel', now - 5 * DAY, false);
    expect(await last('hotel'), 'not finished yet').toBeUndefined();
    expect(await asks()).toBe(true);
    await finishWorkout(going.id, db, now - 5 * DAY + 60_000);
    expect(await last('hotel')).toBe(now - 5 * DAY + 60_000);
    expect(await asks()).toBe(false);
    expect(await last('home')).toBeUndefined();
  });

  it('after Undo of Finish it goes back to the workout before', async () => {
    await trained('hotel', now - 40 * DAY);
    const s = await trained('hotel', now - 2 * DAY);
    expect(await asks()).toBe(false);
    expect(await reopenWorkout(s.id, undefined, db)).toBe(true);
    expect(await last('hotel')).toBe(now - 40 * DAY + 60_000);
    expect(await asks(), 'the one before is older than 30 days').toBe(true);
  });

  it('after a workout is deleted it is the one left, or none', async () => {
    const a = await trained('hotel', now - 50 * DAY);
    const b = await trained('hotel', now - 3 * DAY);
    await db.sessions.delete(b.id);
    expect(await last('hotel')).toBe(now - 50 * DAY + 60_000);
    await db.sessions.delete(a.id);
    expect(await last('hotel')).toBeUndefined();
    expect(await asks()).toBe(true);
  });

  it('an imported history (a file order, not a date) never counts', async () => {
    await db.sessions.add({ id: 'imp', gymId: 'hotel', startedAt: now, endedAt: now, imported: true, importSeq: now });
    expect(await last('hotel')).toBeUndefined();
  });

  it('after a restore it is what the restored workouts say; after a merge, the newest of both', async () => {
    await trained('hotel', now - 45 * DAY);
    const parsed = parseBackup(serializeBackup(await exportBackup(db, now)));
    if (!parsed.ok) throw new Error(`backup did not parse: ${JSON.stringify(parsed)}`);
    await trained('hotel', now - 1 * DAY);
    expect(await asks()).toBe(false);
    // Replace: the newer workout was not in the file, so it is gone and the old one is the last.
    await restoreReplace(parsed.backup, db);
    expect(await last('hotel')).toBe(now - 45 * DAY + 60_000);
    expect(await asks()).toBe(true);
    // Merge a file that holds a newer workout there: it counts at once.
    const other = new AnyGymDB(`anygym-gymcheck-g1c-src-${n++}`);
    await other.open();
    await seedGyms(other);
    const s = await startWorkout('hotel', other, now - 4 * DAY);
    await logSet({ id: `g1c-set${++k}`, sessionId: s.id, exerciseId: 'barbell-back-squat', reps: 5, load: bar, kind: 'work' }, other);
    await finishWorkout(s.id, other, now - 4 * DAY + 60_000);
    const file = parseBackup(serializeBackup(await exportBackup(other, now)));
    await other.delete();
    if (!file.ok) throw new Error('backup did not parse');
    await restoreMerge(file.backup, db);
    expect(await last('hotel')).toBe(now - 4 * DAY + 60_000);
    expect(await asks()).toBe(false);
  });

  it('reading never writes: the gyms and workouts are unchanged after a read', async () => {
    await trained('hotel', now - 5 * DAY);
    const before = JSON.stringify([await db.gyms.toArray(), await db.sessions.toArray()]);
    await lastWorkouts(db);
    await lastWorkoutAt('hotel', db);
    expect(JSON.stringify([await db.gyms.toArray(), await db.sessions.toArray()])).toBe(before);
  });
});
