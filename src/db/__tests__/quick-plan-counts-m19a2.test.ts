// PLAN M19a2 part 1 (G's ruling, Dec 10): the weekly goal is ANY finished workout. A Quick workout
// built from a plan day ("Your plan") counts toward the weekly ring, the streak, the first workout and
// workouts / lifted tier badges and the lifted total like any workout; it never counts for plan
// progress (Next up, done days, the plan's week: lib/finishPlan.ts countsForPlan, M19a).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { planById } from '../../data/plans';
import { profileFor } from '../../data/order';
import { badgeProgress } from '../../lib/badges/progress';
import { countsForPlan } from '../../lib/finishPlan';
import type { Concept, QuickItem } from '../../lib/quick';
import { applyTrim, trimDay } from '../../lib/timeBudget';
import { listBadges, badgesOfSession } from '../badges';
import { badgeContext, workoutEarned } from '../finishEarned';
import { makeGym } from '../gyms';
import { choosePlan } from '../planState';
import { startBuilt } from '../quick';
import { AnyGymDB } from '../schema';
import type { Gym, Session } from '../types';
import { finishWorkout } from '../workoutFinish';

let db: AnyGymDB;
let gym: Gym;
let seq = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-m19a2-quick-counts-${seq++}`);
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

/** One working set of 8 x 135 lb per exercise. */
async function logOne(s: Session) {
  let order = 0;
  for (const id of s.exerciseIds ?? []) await db.sets.add({ id: `${s.id}-${id}`, sessionId: s.id, exerciseId: id, order: order++, kind: 'work', reps: 8, uncertain: false, load: { kind: 'barbell', unit: 'lb', total: 135 } as never });
}

const pointer = async () => {
  const st = (await db.planState.get('active'))!;
  return { nextDayIndex: st.nextDayIndex, weekIndex: st.weekIndex, doneDays: st.doneDays, partial: st.partial ?? {} };
};

/** Starts "Your plan" in Quick at `at`, logs a set per exercise and finishes it an hour later. */
async function quickFromDay1(at: number): Promise<Session> {
  const s = await startBuilt(gym.id, planDeck(), 15, db, at);
  expect(s.quickStyle).toBe('plan');
  await logOne(s);
  const r = await finishWorkout(s.id, db, at + 3600_000);
  expect(r.saved).toBe(true);
  return (await db.sessions.get(s.id))!;
}

// Monday to Friday of two weeks in a row (Nov 30 and Dec 7, 2026 are Mondays), 9 AM phone time.
const days = [30, 31, 32, 33, 34, 37, 38, 39, 40, 41].map((d) => new Date(2026, 10, d, 9).getTime());

describe('a Quick workout built from a plan day counts like any workout, never for the plan (PLAN M19a2)', () => {
  it('the first one: weekly ring 1 of the goal, the first workout badge, its lifted total; the plan stays', async () => {
    const before = await pointer();
    const s = await quickFromDay1(days[0]!);
    expect(countsForPlan(s)).toBe(false);
    const earned = (await workoutEarned(s.id, (id) => id, 'lb', db))!;
    expect(earned.week.count).toBe(1);
    expect(earned.week.goal).toBe(planById('five-day-split')!.daysPerWeek);
    expect(earned.lifted).toBeGreaterThan(0);
    expect((await badgesOfSession(s.id, db)).map((b) => b.id)).toContain('first-workout');
    expect(await pointer()).toEqual(before);
  });

  it('ten of them over two full weeks: the ring is complete, a two week streak, the 10 workouts tier and a lifted tier; the plan never moved', async () => {
    const before = await pointer();
    let last: Session | undefined;
    // Each finish screen reads what it earned (and stores its badges), as the app does.
    for (const at of days) {
      last = await quickFromDay1(at);
      await workoutEarned(last.id, (id) => id, 'lb', db);
    }
    const earned = (await workoutEarned(last!.id, (id) => id, 'lb', db))!;
    expect(earned.week).toEqual({ count: 5, goal: 5, complete: true });
    expect(earned.streakWeeks).toBe(2);
    const ids = (await listBadges(db)).map((b) => b.id);
    expect(ids).toEqual(expect.arrayContaining(['first-workout', 'week-complete', 'workouts-t1']));
    expect(ids.some((id) => id.startsWith('lifted-'))).toBe(true);
    // The Badges page reads the same counted workouts: 10 of them.
    const ctx = await badgeContext(db);
    const tiers = badgeProgress(await listBadges(db), ctx.facts, ctx.goal, days[9]! + 3600_000);
    expect(tiers.find((e) => e.id.startsWith('workouts-'))?.progress).toBe('10 of 50 workouts');
    // Plan progress ignores every one of them (M19a).
    expect(await pointer()).toEqual(before);
  });
});
