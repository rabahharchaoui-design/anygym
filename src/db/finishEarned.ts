// "What did this workout earn" (PLAN M18a): the one read the finish screen calls (M18b), and the
// award on save. Everything is derived from saved data by the pure rules (lib/streak, lib/badges,
// lib/prRows over the one record rule of db/history.ts); only the badges are stored (db/badges.ts),
// once ever, dated with the workout's save. A workout still going, imported or with warm ups only
// earns nothing, and a number the app does not know (the Time of an imported workout) is null.
import { planById } from '../data/plans';
import { samePlanFamily } from '../data/planFamily';
import { earnedBy, newCity, type BadgeFacts, type BadgeId, type EarnedBadge } from '../lib/badges';
import { totalLifted } from '../lib/load';
import { prRows, type PrRow } from '../lib/prRows';
import { countsAsWorkout, weekCount, weeklyGoal, weekStreak, type WeekCount, type WorkoutFact } from '../lib/streak';
import { vsLastPercent, type ComparableWorkout } from '../lib/vsLast';
import { sessionTime, type WorkoutTime } from '../lib/workoutTime';
import { isWorkSet, workSetCount } from '../lib/workSets';
import { awardBadges, badgesOfSession } from './badges';
import { finishedWins } from './history';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Unit, WorkoutSet } from './types';

export type WorkoutEarned = {
  /** Start to save; null when unknown. */
  time: WorkoutTime | null;
  /** Working sets (warm ups never count). */
  sets: number;
  /** Total lifted of the working sets in `unit` (0 when none is known). */
  lifted: number;
  unit: Unit;
  /** This week's workouts against the plan's goal (or 3), counting this one. */
  week: WeekCount;
  /** Weeks in a row hitting the goal (SPEC 17), as of this workout. */
  streakWeeks: number;
  /** One row per lift with a new record. */
  prs: PrRow[];
  /** The badges this workout earned (stored now when they were not yet), in catalog order. */
  badges: EarnedBadge[];
  /** PLAN M18b: whole percent more lifted than the true last time (lib/vsLast), or null: no line. */
  vsLast: number | null;
  /** PLAN M18b: the gym's town when this is the first workout or run there (the new-city rule), else null. */
  newCity: string | null;
  /** When Finish saved it (the share image's date), or null while it is not saved. */
  savedAt: number | null;
};

type Context = { facts: WorkoutFact[]; comparable: ComparableWorkout[]; goal: number; runs: { city?: string; startedAt: number; endedAt?: number }[] };

/** Every saved workout as facts, the weekly goal and the runs' cities. */
export async function badgeContext(db: AnyGymDB): Promise<Context> {
  const [sessions, sets, gyms, runs, state] = await Promise.all([db.sessions.toArray(), db.sets.toArray(), db.gyms.toArray(), db.runs.toArray(), db.planState.get('active')]);
  const bySession = new Map<string, WorkoutSet[]>();
  for (const x of sets) bySession.set(x.sessionId, [...(bySession.get(x.sessionId) ?? []), x]);
  const cityOf = new Map(gyms.map((g) => [g.id, g.city?.trim() || undefined]));
  const facts = sessions.map((s): WorkoutFact => {
    const own = bySession.get(s.id) ?? [];
    const city = cityOf.get(s.gymId);
    return { id: s.id, startedAt: s.startedAt, ...(s.endedAt !== undefined ? { endedAt: s.endedAt } : {}), imported: s.imported, workSets: workSetCount(own), liftedLb: totalLifted(own.filter(isWorkSet), 'lb'), ...(city ? { city } : {}) };
  });
  // The same workouts as "is it the same one as last time" reads them (lib/vsLast), in lb for all.
  const comparable = sessions.map((s, i): ComparableWorkout => {
    const work = (bySession.get(s.id) ?? []).filter(isWorkSet);
    return { id: s.id, startedAt: s.startedAt, counts: countsAsWorkout(facts[i]!), ...(s.planId ? { planId: s.planId } : {}), ...(s.dayId ? { dayId: s.dayId } : {}), exercises: [...new Set(work.map((x) => x.exerciseId))], lifted: facts[i]!.liftedLb };
  });
  return { facts, comparable, goal: weeklyGoal(planById(state?.planId)?.daysPerWeek), runs: runs.map((r) => ({ ...(r.city ? { city: r.city } : {}), startedAt: r.startedAt, ...(r.endedAt !== undefined ? { endedAt: r.endedAt } : {}) })) };
}

/**
 * What this workout earned, and its new badges stored (never twice: a second call, a reload or a
 * double Finish returns the same badges with their first date). Undefined while it is not finished.
 */
/**
 * PLAN 5.3: the badges judged outside this file (db/gymBadges.ts: Hotel hero, Iron week, Plate
 * master), handed in by the finish screen's file so their code never joins the first download.
 */
export type MoreBadges = (sessionId: string, facts: readonly WorkoutFact[], db: AnyGymDB) => Promise<BadgeId[]>;

export async function workoutEarned(sessionId: string, nameOf: (exerciseId: string) => string, unit: Unit, db: AnyGymDB = defaultDb, more?: MoreBadges): Promise<WorkoutEarned | undefined> {
  const won = await finishedWins(sessionId, nameOf, db);
  if (!won) return undefined;
  const { session, sets, groups } = won;
  const ctx = await badgeContext(db);
  const fact = ctx.facts.find((f) => f.id === sessionId)!;
  const counted = countsAsWorkout(fact);
  const prs = counted ? prRows(groups) : [];
  const upTo = ctx.facts.filter((f) => f.startedAt <= session.startedAt);
  const facts: BadgeFacts = { workout: fact, workouts: ctx.facts, runs: ctx.runs, prs: prs.length, goal: ctx.goal };
  // A badge write that fails (a full phone) never hides the saved workout: its sets and totals show,
  // and the next read (a reload, a later visit) awards the badges then (open bug: finish badge write).
  if (counted && session.endedAt !== undefined) {
    const extra = more ? await more(sessionId, ctx.facts, db).catch(() => []) : [];
    await awardBadges([...earnedBy(facts), ...extra], sessionId, session.endedAt, db).catch(() => undefined);
  }
  const mine = ctx.comparable.find((c) => c.id === sessionId)!;
  return {
    time: sessionTime(session),
    sets: workSetCount(sets),
    lifted: totalLifted(sets.filter(isWorkSet), unit),
    unit,
    week: counted ? weekCount(upTo, session.startedAt, ctx.goal) : { count: 0, goal: ctx.goal, complete: false },
    streakWeeks: counted ? weekStreak(upTo, session.startedAt, ctx.goal) : 0,
    prs,
    badges: await badgesOfSession(sessionId, db),
    vsLast: counted ? vsLastPercent(mine, ctx.comparable, samePlanFamily) : null,
    newCity: counted && newCity(facts) ? fact.city! : null,
    savedAt: session.endedAt ?? null,
  };
}

/** Finish's award (PLAN M18a): the badges of a just saved workout, stored now. Never throws: a failure leaves the save as it is, and the next read awards them. */
export async function awardOnSave(sessionId: string, db: AnyGymDB = defaultDb, more?: MoreBadges): Promise<EarnedBadge[]> {
  try {
    return (await workoutEarned(sessionId, (id) => id, 'lb', db, more))?.badges ?? [];
  } catch {
    return [];
  }
}
