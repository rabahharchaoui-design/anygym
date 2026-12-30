// A newly earned badge on a full phone: the cached pictures go once and the badge is stored on the
// second try, for a finished workout and a finished run. Still full, or another error: as before.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { awardBadges, listBadges } from '../badges';
import { awardOnSave, workoutEarned } from '../finishEarned';
import { runBadges } from '../runEarned';
import { AnyGymDB } from '../schema';
import type { Run } from '../types';
import { finishWorkout, logSet, startWorkout } from '../workouts';
import { failWrites, quota } from './failWrites';
import { freedPictures, fullPhoneCases, watchPictures } from './fullPhone';

let n = 0;
let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-badge-quota-${n++}`);
  await db.open();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

/**
 * As the phone's own database says it: the write request itself fails (not a throw before it), which
 * Dexie hands on from a bulk write as a BulkError. The first `times` adds to the badges fail.
 */
async function badgeRequestsFail(times: number, error: () => Error = quota): Promise<() => number> {
  let tried = 0;
  db.close(); // a layer under the tables is only taken up on opening
  db.use({
    stack: 'dbcore',
    name: 'full',
    create: (down) => ({
      ...down,
      table: (name) => {
        const table = down.table(name);
        if (name !== 'badges') return table;
        return { ...table, mutate: (req) => (req.type === 'add' && ++tried <= times ? Promise.resolve({ numFailures: 1, failures: { 0: error() }, results: [], lastResult: undefined }) : table.mutate(req)) };
      },
    }),
  });
  await db.open();
  return () => tried;
}

fullPhoneCases(() => db, [
  {
    what: 'a newly earned badge',
    ready: async () => {
      await awardBadges(['first-workout'], 's1', 1000, db);
      return () => awardBadges(['first-workout', 'new-pr'], 's2', 2000, db);
    },
    full: (d) => d.badges,
    on: 'creating',
    saved: async () =>
      expect(await listBadges(db)).toEqual([
        { id: 'first-workout', earnedAt: 1000, sessionId: 's1' },
        { id: 'new-pr', earnedAt: 2000, sessionId: 's2' },
      ]),
  },
]);

async function finished(): Promise<string> {
  const s = await startWorkout('g1', db, 1_000);
  await logSet({ id: 'b1', sessionId: s.id, exerciseId: 'barbell-back-squat', reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] }, kind: 'work' }, db);
  await finishWorkout(s.id, db, 1_000 + 45 * 60_000);
  return s.id;
}

async function ran(): Promise<string> {
  const points = Array.from({ length: 401 }, (_, i) => [40.78 + (i * 15) / 111_195, -73.96, i * 5000, 5] as [number, number, number, number]);
  const run: Run = { id: 'r1', startedAt: 0, endedAt: 2_000_000, type: 'free', movingSec: 2000, elapsedSec: 2000, distanceM: 6000, points, gaps: [], splits: [], splitUnit: 'km', timedM: 6000, autoPauses: [] };
  await db.runs.put(run);
  return run.id;
}

const saves = [
  ['a finished workout', finished, (id: string) => awardOnSave(id, db), 'first-workout'],
  ['a finished run', ran, (id: string) => runBadges(id, db), '5k'],
] as const;

describe.each(saves)('%s on a full phone', (_what, ready, award, badge) => {
  it('full once: the badge is stored once and handed back', async () => {
    const id = await ready();
    watchPictures();
    const tries = await badgeRequestsFail(1);
    expect((await award(id)).map((b) => b.id)).toContain(badge);
    expect(tries()).toBe(2);
    expect(freedPictures()).toEqual([...PICTURE_CACHES]);
    expect((await listBadges(db)).filter((b) => b.id === badge)).toHaveLength(1);
  });

  it('still full: no badge and no error, the next read stores it', async () => {
    const id = await ready();
    watchPictures();
    const tries = await badgeRequestsFail(2);
    await expect(award(id)).resolves.toEqual([]);
    expect(tries()).toBe(2);
    expect(await listBadges(db)).toEqual([]);
    expect((await award(id)).map((b) => b.id)).toContain(badge);
  });

  it('another error: tried once, nothing freed', async () => {
    const id = await ready();
    watchPictures();
    const tries = await badgeRequestsFail(1, () => new Error('disk'));
    await expect(award(id)).resolves.toEqual([]);
    expect(tries()).toBe(1);
    expect(freedPictures()).toEqual([]);
  });
});

it('the finish screen read shows the badge it could only store on the second try', async () => {
  const id = await finished();
  watchPictures();
  failWrites(db.badges, 'creating', 1);
  expect((await workoutEarned(id, (x) => x, 'lb', db))?.badges.map((b) => b.id)).toContain('first-workout');
});
