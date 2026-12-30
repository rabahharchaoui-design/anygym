// Review Dec 30: a restore that added finished runs says so. Merge with every workout already here and
// a new run used to say "Nothing new", and the restore sheet never named the finished runs in the file.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { exportBackup, restoreMerge, restoreReplace, type RestoreResult } from '../backup';
import { parseBackup, serializeBackup, summarize, summaryLine } from '../../lib/backup';
import { RUN_BACK, restoredWords } from '../../lib/restoreWords';
import type { Run } from '../types';

const dbs: AnyGymDB[] = [];
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});

const run = (id: string): Run => ({ id, startedAt: 1000, endedAt: 61_000, type: 'free', movingSec: 60, elapsedSec: 60, distanceM: 200, points: [[45.1, -122.3, 1000, 5]], gaps: [], splits: [] });

async function phone(workouts: string[], runs: string[]) {
  const db = new AnyGymDB(`restore-runs-${Math.random()}`);
  dbs.push(db);
  await db.open();
  const gym = makeGym({ name: 'Club', type: 'full', unit: 'lb', isActive: true }, 1);
  await db.gyms.add(gym);
  for (const id of workouts) await db.sessions.add({ id, gymId: gym.id, startedAt: 1000, endedAt: 2000, imported: false });
  for (const id of runs) await db.runs.add(run(id));
  return db;
}

async function fileOf(workouts: string[], runs: string[]) {
  const parsed = parseBackup(serializeBackup(await exportBackup(await phone(workouts, runs))));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.backup;
}

const said = (mode: 'merge' | 'replace', r: RestoreResult, inFile: number) => restoredWords(mode, r.workouts, inFile, !!r.run, r.runs);

describe('a restore says the finished runs it added', () => {
  it('Merge: one new run and no new workout is not "Nothing new"', async () => {
    const file = await fileOf(['a', 'b'], ['r1', 'r2']);
    const here = await phone(['a', 'b'], ['r1']);
    const result = await restoreMerge(file, here);
    expect(await here.runs.count()).toBe(2);
    expect(said('merge', result, 2)).toBe('Restored 1 run. Every workout is already here.');
  });

  it('Merge: workouts and runs together, with the already here words as they were', async () => {
    const result = await restoreMerge(await fileOf(['a', 'b', 'c'], ['r1', 'r2']), await phone(['a'], []));
    expect(said('merge', result, 3)).toBe('Restored 2 workouts and 2 runs. 1 already here, left as it is');
  });

  it('Merge: nothing added still says "Nothing new"', async () => {
    const result = await restoreMerge(await fileOf(['a'], ['r1']), await phone(['a'], ['r1']));
    expect(result).toEqual({ workouts: 0, sets: 0 });
    expect(said('merge', result, 1)).toBe('Nothing new. Every workout is already here.');
  });

  it('Replace counts every finished run in the file, never the unfinished one', async () => {
    const file = await fileOf(['a'], ['r1']);
    const { endedAt: _ended, ...open } = run('open');
    file.tables.runs.push({ ...open, startedAt: 5000 });
    const result = await restoreReplace(file, await phone([], ['old']));
    expect(result).toEqual({ workouts: 1, sets: 0, runs: 1, run: true });
    expect(said('replace', result, 1)).toBe(`Restored 1 workout and 1 run. ${RUN_BACK}`);
  });

  it('a file with runs only never speaks of workouts it does not have', () => {
    expect(restoredWords('merge', 0, 0, false, 2)).toBe('Restored 2 runs');
    expect(restoredWords('replace', 0, 0, false, 1)).toBe('Restored 1 run');
    expect(restoredWords('merge', 0, 2, true, 1)).toBe(`Restored 1 run. Every workout is already here. ${RUN_BACK}`);
  });

  it('the restore sheet names the finished runs in the file, and only when there are some', async () => {
    const file = await fileOf(['a'], ['r1', 'r2']);
    file.exportedAt = new Date(2026, 11, 30).getTime();
    expect(summaryLine(summarize(file))).toBe('This backup has 1 workout, 0 sets, 1 gym, 2 runs, from Dec 30, 2026.');
    file.tables.runs = [];
    expect(summaryLine(summarize(file))).toBe('This backup has 1 workout, 0 sets, 1 gym, from Dec 30, 2026.');
  });
});
