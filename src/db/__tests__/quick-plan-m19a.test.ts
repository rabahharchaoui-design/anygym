// PLAN M19a bug 1: a workout built in Quick from the plan's day ("Your plan", or "Got N min?" which
// opens Quick) is saved like any workout but never moves the plan: Next up, the done days and the
// plan's week (weekIndex) stay. It still counts toward the weekly goal ring, the streak and the badges
// like any workout (PLAN M19a2, quick-plan-counts-m19a2.test.ts). A plan day started from Today still does. A Quick workout already in History never
// counts later either (computed on read, nothing stored is changed).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { planById } from '../../data/plans';
import { profileFor } from '../../data/order';
import type { Concept, QuickItem } from '../../lib/quick';
import { dayIdOf } from '../../lib/plans';
import { applyTrim, trimDay } from '../../lib/timeBudget';
import { makeGym } from '../gyms';
import { choosePlan, NextDayRefusedError, setFinishNextDay } from '../planState';
import { startBuilt } from '../quick';
import { readSchedule } from '../schedule';
import { AnyGymDB } from '../schema';
import type { Gym, Session } from '../types';
import { finishWorkout } from '../workoutFinish';
import { startPlanDay } from '../workoutStart';

let db: AnyGymDB;
let gym: Gym;
let seq = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-m19a-quick-plan-${seq++}`);
  await db.open();
  gym = makeGym({ name: 'Synthetic full gym', type: 'full', unit: 'lb', isActive: true });
  await db.gyms.add(gym);
  await choosePlan('five-day-split', db, 1);
});
afterEach(async () => {
  await db.delete();
});

/** The Quick "Your plan" deck of Day 1, fitted to 15 minutes, as the screen hands it to startBuilt. */
function planDeck(): Pick<Concept, 'items' | 'plan'> & { id: 'plan' } {
  const plan = planById('five-day-split')!;
  const day = plan.days[0]!;
  const trim = trimDay(day, { budget: 15, profileOf: profileFor }).trim!;
  const items: QuickItem[] = applyTrim(day, trim).blocks.flatMap((b) =>
    b.items.map((it) => ({ id: it.exerciseId, slot: it.exerciseId, origin: it.exerciseId, name: it.name, pattern: null, sets: b.sets ?? 1, reps: it.reps, seconds: it.seconds, restSec: b.restSec ?? 0, why: 'x' })),
  );
  return { id: 'plan', items, plan: { planId: plan.id, dayIndex: 0, weekIndex: 0, day, trim } };
}

/** Every exercise of the workout gets 6 working sets: the whole (trimmed) day and more. */
async function logAll(s: Session) {
  let order = 0;
  for (const id of s.exerciseIds ?? []) for (let k = 0; k < 6; k++) await db.sets.add({ id: `${s.id}-${id}-${k}`, sessionId: s.id, exerciseId: id, order: order++, kind: 'work', reps: 8, uncertain: false, load: { kind: 'barbell', unit: 'lb', total: 135 } as never });
}

const pointer = async () => {
  const st = (await db.planState.get('active'))!;
  return { nextDayIndex: st.nextDayIndex, weekIndex: st.weekIndex, doneDays: st.doneDays, partial: st.partial ?? {} };
};

describe('a Quick workout never moves the plan (PLAN M19a)', () => {
  it('"Your plan" built in Quick: saved, all of it done, and Next up, done days and week stay', async () => {
    const before = await pointer();
    const s = await startBuilt(gym.id, planDeck(), 15, db, 1000);
    expect(s.planId).toBe('five-day-split');
    expect(s.quickStyle).toBe('plan');
    await logAll(s);
    const r = await finishWorkout(s.id, db, 2000);
    expect(r.saved).toBe(true);
    expect(r.saved && r.progress).toBeFalsy();
    expect(await pointer()).toEqual(before);
    // The finish screen's Change cannot move it either.
    await expect(setFinishNextDay(s.id, 3, db)).rejects.toBeInstanceOf(NextDayRefusedError);
    expect(await pointer()).toEqual(before);
  });

  it('the same day started from Today still moves the plan on', async () => {
    const s = await startPlanDay(gym.id, 'five-day-split', 0, db, 1000);
    await logAll((await db.sessions.get(s.id))!);
    const r = await finishWorkout(s.id, db, 2000);
    expect(r.saved && r.progress?.complete).toBe(true);
    expect((await pointer()).nextDayIndex).toBe(1);
  });

  it('a Quick workout already in History (finished today, fixed schedule) is not a plan day done this week or today', async () => {
    const now = new Date(2026, 11, 9, 18).getTime();
    // A Wednesday, on a Monday to Friday schedule.
    await db.profile.put({ id: 'me', defaultUnit: 'lb', createdAt: 1, intake: { days: 5, scheduleStyle: 'fixed', weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'] } } as never);
    const at = new Date(2026, 11, 9, 9).getTime();
    const quick: Session = { id: 'old-quick', gymId: gym.id, startedAt: at, endedAt: at + 1800_000, imported: false, planId: 'five-day-split', dayId: dayIdOf(planById('five-day-split')!.days[0]!), quickStyle: 'plan', exerciseIds: ['barbell-back-squat'] };
    await db.sessions.add(quick);
    await logAll(quick);
    const r = await readSchedule(now, db);
    expect(r.weekDays).toEqual([]);
    expect(r.restDay).toBeNull();
    // The same workout started as the plan day counts (the control): Day 1 done this week and today.
    const { quickStyle: _q, ...asPlanDay } = quick;
    await db.sessions.put(asPlanDay);
    const counted = await readSchedule(now, db);
    expect(counted.weekDays).toEqual([0]);
    expect(counted.restDay).not.toBeNull();
  });

  it('on a flexible plan, "Your plan" built in Quick never moves its own day away (48 hour rule); any other workout of the same sets still does', async () => {
    const now = new Date(2026, 11, 9, 18).getTime();
    await db.profile.put({ id: 'me', defaultUnit: 'lb', createdAt: 1, intake: { scheduleStyle: 'flexible' } } as never);
    const at = now - 3600_000;
    const day1 = dayIdOf(planById('five-day-split')!.days[0]!);
    const legs = ['barbell-back-squat', 'angled-machine-leg-press', 'machine-lying-leg-curl'];
    const quick: Session = { id: 'q', gymId: gym.id, startedAt: at, endedAt: at + 1800_000, imported: false, planId: 'five-day-split', dayId: day1, quickStyle: 'plan', exerciseIds: legs };
    await db.sessions.add(quick);
    await logAll(quick);
    expect((await readSchedule(now, db)).resolved?.dayIndex).toBe(0);
    // The control (PLAN 3.6f unchanged): the same legs in a workout picked by hand move Day 1 away.
    await db.sessions.put({ id: 'q', gymId: gym.id, startedAt: at, endedAt: at + 1800_000, imported: false, exerciseIds: legs });
    expect((await readSchedule(now, db)).resolved?.dayIndex).not.toBe(0);
  });
});
