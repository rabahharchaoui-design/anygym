// Open bug "finish badge write" (fix-bugs-1211b; tests/codex-tfa-finish-badge-write.spec.ts): a badge
// write that fails after Finish never fails the Finish, never loses the workout, and never hides its
// sets and totals; the next read awards the badge.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { awardOnSave, workoutEarned } from '../finishEarned';
import { AnyGymDB } from '../schema';
import { finishWorkout, logSet, startWorkout } from '../workouts';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-badge-write-${Math.random()}`);
  await db.open();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

async function finished() {
  const s = await startWorkout('g1', db, 1_000);
  await logSet({ id: 'b1', sessionId: s.id, exerciseId: 'barbell-back-squat', reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] }, kind: 'work' }, db);
  expect(await finishWorkout(s.id, db, 1_000 + 45 * 60_000)).toMatchObject({ saved: true });
  return s.id;
}

it('a full phone on the badge write: Finish stays saved, the stats still show, the next read awards it', async () => {
  const id = await finished();
  const add = vi.spyOn(db.badges, 'bulkAdd').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
  await expect(awardOnSave(id, db)).resolves.toEqual([]);
  const earned = await workoutEarned(id, (x) => x, 'lb', db);
  expect(earned).toMatchObject({ sets: 1, lifted: 675, badges: [] });
  expect(add).toHaveBeenCalled();
  expect((await db.sessions.get(id))?.endedAt).toBeDefined();
  expect(await db.sets.where('sessionId').equals(id).count()).toBe(1);

  add.mockRestore();
  const later = await workoutEarned(id, (x) => x, 'lb', db);
  expect(later?.badges.map((b) => b.id)).toContain('first-workout');
});
