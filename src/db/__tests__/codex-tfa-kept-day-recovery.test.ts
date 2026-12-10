import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { ensureFirstGym } from '../bootstrap';
import { choosePlan } from '../planState';
import { saveGeneratedPlan } from '../savedPlans';
import { readSchedule } from '../schedule';
import { finishWorkout, startPlanDay } from '../workouts';
import { fillPlanDay } from './fillPlanDay';

const db = new AnyGymDB('codex-tfa-kept-day-recovery');
afterEach(async () => { await db.delete(); });

// SPEC 0, 7.3 and 20.3: recovery suggestions reflect earlier logged work;
// the kept partial workout alone must not move its day away.
// reports/codex/audit-audit-theme-plans-and-schedule-20261201.md, MAJOR finding 1.
it('counts an earlier full workout of the kept day for flexible schedule recovery', async () => {
  await db.open();
  const now = new Date(2026, 10, 30, 12).getTime();
  const hour = 3_600_000;
  const gym = await ensureFirstGym(db);
  const id = 'mine-tfa-kept-recovery';
  await saveGeneratedPlan({ id, name: 'Chest', daysPerWeek: 1, progressionMode: 'double', days: [
    { n: 1, name: 'Chest', blocks: [{ type: 'single', id: 'dumbbell-bench-press', exercise: 'dumbbell-bench-press', sets: 5, reps: [8, 12], restSec: 120 }] },
  ] }, db, now - 24 * hour);
  await choosePlan(id, db, now - 24 * hour);
  // A fixed schedule permits training the same day again. Switching to flexible
  // afterward leaves both authentic finished sessions for the recovery read.
  // Intake accepts 2–6 days; the saved one-day plan supplies the schedule under test.
  const profile = { id: 'me' as const, defaultUnit: 'lb' as const, createdAt: 1,
    intake: { scheduleStyle: 'fixed' as const, weekdays: ['mon' as const], days: 2 as const } };
  await db.profile.put(profile);
  const full = await startPlanDay(gym.id, id, 0, db, now - 20 * hour);
  expect(await fillPlanDay(db, full.id)).toBe(5);
  expect(await finishWorkout(full.id, db, now - 19 * hour)).toMatchObject({ saved: true, progress: { complete: true } });
  const partial = await startPlanDay(gym.id, id, 0, db, now - 2 * hour);
  expect(await fillPlanDay(db, partial.id, undefined, 1)).toBe(1);
  expect(await finishWorkout(partial.id, db, now - hour)).toMatchObject({ saved: true, progress: { share: 0.2 } });
  await db.profile.put({ ...profile, intake: { ...profile.intake, scheduleStyle: 'flexible' } });

  // Control: the partial session by itself is ignored for its kept day.
  const fullSets = await db.sets.where('sessionId').equals(full.id).toArray();
  await db.sets.bulkDelete(fullSets.map((set) => set.id));
  expect((await readSchedule(now, db)).resolved).toMatchObject({ dayIndex: 0, kept: true });
  await db.sets.bulkPut(fullSets);

  // The separate full workout still requires the chest to rest for 48 hours.
  expect((await readSchedule(now, db)).resolved).toMatchObject({
    dayIndex: null, deferred: [0], eligibleAt: full.startedAt + 48 * hour,
  });
});
