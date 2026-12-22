import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { provingLog, readHelped, readRecoveryLog, readTraining, readTrainingLog } from '../training';
import { targetMenu } from '../../lib/quickCards';
import { quickLabel } from '../../lib/workoutLabel';
import { countedTraining } from '../../lib/plan/recovery';
import type { WorkoutSet } from '../types';

const now = new Date(2026, 11, 18, 12).getTime();
let db: AnyGymDB;
let name: string;
beforeEach(async () => { name = `tf1-${Math.random()}`; db = new AnyGymDB(name); await db.open(); });
afterEach(async () => { db.close(); await Dexie.delete(name); });
async function workout(exerciseId: string) {
  const rows: WorkoutSet[] = [0, 1, 2].map((order) => ({ id: `s${order}`, sessionId: 'w', exerciseId, order, kind: 'work', reps: 8, load: { kind: 'bodyweight', unit: 'lb', total: 0 }, uncertain: false }));
  await db.sessions.put({ id: 'w', gymId: 'g', startedAt: now - 1000, endedAt: now, imported: false });
  await db.sets.bulkPut(rows);
  return rows;
}

it('barbell deadlift counts lower back, not Legs, as trained', async () => {
  await workout('deadlift');
  const menu = targetMenu(await readRecoveryLog(now, db), now).targets;
  expect(menu.find((x) => x.id === 'legs')!.fact).not.toBe('Trained today');
  expect(await readTraining(now, db)).toEqual({ 'lower back': now - 1000 });
});

it('Romanian deadlift counts hamstrings, not Back or Pull, across readers', async () => {
  const rows = await workout('romanian-deadlift');
  const menu = targetMenu(await readRecoveryLog(now, db), now).targets;
  for (const id of ['back', 'pull']) expect(menu.find((x) => x.id === id)!.fact).not.toBe('Trained today');
  expect(quickLabel(provingLog(now, rows))).toBe('Quick · Legs');
  expect(await readTraining(now, db)).toEqual({ hamstrings: now - 1000 });
  const log = await readTrainingLog(now, db);
  expect(log[0]!.sets).toEqual({ hamstrings: 3 });
  expect(countedTraining(log, now)).toEqual({ hamstrings: now - 1000 });
  expect((await readHelped(now, db)).hamstrings).toBeUndefined();
});
