import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { choosePlan, getPlanState, setNextDay } from '../planState';
import { finishWorkout, startPlanDay } from '../workouts';
import { fillPlanDay } from './fillPlanDay';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB('anygym-tfa-fixed-plan-pass');
  await db.open();
});
afterEach(async () => { await db.delete(); });

// SPEC 6 (weekly table uses that week's prescription) and 7.5 (Six Week Volume Builder).
// reports/codex/audit-audit-theme-plans-and-schedule-20261129.md, finding 1.
it.fails('keeps the remaining days in week 1 when Day 5 is completed first', async () => {
  await choosePlan('six-week-volume', db, 1000);
  await setNextDay(4, db); // Fixed schedule: no recovery rotation has been stored.
  const last = await startPlanDay('gym', 'six-week-volume', 4, db, 2000);
  expect(last.weekIndex).toBe(0);
  await fillPlanDay(db, last.id);
  expect(await finishWorkout(last.id, db, 3000)).toMatchObject({ saved: true, progress: { complete: true } });
  expect(await getPlanState(db)).toMatchObject({ weekIndex: 0, nextDayIndex: 0, doneDays: [4] });

  for (let day = 0; day < 4; day++) {
    const session = await startPlanDay('gym', 'six-week-volume', day, db, 4000 + day * 2000);
    expect(session.weekIndex).toBe(0);
    await fillPlanDay(db, session.id);
    expect(await finishWorkout(session.id, db, 5000 + day * 2000)).toMatchObject({ saved: true, progress: { complete: true } });
    expect((await getPlanState(db))!.weekIndex).toBe(day === 3 ? 1 : 0);
  }
});
