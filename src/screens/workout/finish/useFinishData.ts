// Everything the finish screen reads (PLAN M18b), kept from the minimal screen (SPEC 21.1, PLAN
// 2.0a, 3.4, 3.6f, 3.6j) plus what the workout earned (db/finishEarned.ts, PLAN M18a): the saved
// workout, its unit, the plan day's progress, what is up next and the Change of the next day.
// Numbers come from the logic only; this file picks and passes them on.
import { useState } from 'react';
import { pickFinishNextDay, useFinishRead } from '../../../hooks/useFinishRead';
import { finishMoreBadges } from '../../../hooks/finishAward';
import { useSchedule } from '../../../hooks/useSchedule';
import { restingWords } from '../../../lib/plan/scheduleWords';
import { countsForPlan } from '../../../lib/finishPlan';
import { adjustEntries, dayProgress, dayWorkout, doneCounts, startedCount } from '../../../lib/planWorkout';
import { dayIndexOf } from '../../../lib/plans';
import { finishRows, slotProgress } from '../../../lib/swap';
import { trimmedPlan } from '../../../lib/timeBudget';
import { planById } from '../../../data/plans';
import { samePlanFamily } from '../../../data/planFamily';
import { exerciseNamer } from '../../history/historyWords';

export function useFinishData(sessionId: string) {
  const [changeFailed, setChangeFailed] = useState(false);
  // What it earned (stats, week, streak, PRs, badges, the percent and the city), badges stored once;
  // the plan as Finish left it (read, never written on mount): the next up line shows this, live.
  const { detail, planLive } = useFinishRead(sessionId, exerciseNamer, finishMoreBadges);
  // The one next day rule, the same read Today shows (PLAN 3.6f): the two can never disagree.
  const schedule = useSchedule(true);

  const d = detail.data?.d ?? null;
  const plan = d ? planById(d.session.planId) : undefined;
  // PLAN M19a: a Quick workout built from the plan's day is no plan day here (no progress, no Change).
  const dayIndex = plan && d && countsForPlan(d.session) ? dayIndexOf(plan, d.session.dayId) : -1;
  // The rows the lifter really had (PLAN 2.2d round 2: rows added or removed, kept on the session).
  const planDay = plan && d && dayIndex >= 0 ? dayWorkout(trimmedPlan(plan, dayIndex, d.session.trim, d.session.weekIndex ?? 0), dayIndex, d.session.weekIndex ?? 0) : [];
  // Swaps are read against the plan day: none without one (a Quick workout built from it, M19a).
  const swaps = dayIndex >= 0 ? d?.session.swaps : undefined;
  // A changed workout (PLAN 3.4): the rows it really had, and one slot per plan exercise in the count.
  const dayEntries = d && swaps?.length ? finishRows(planDay, d.session, d.sets, exerciseNamer(d.session)) : adjustEntries(planDay, d?.session.rowAdjust);
  const counted = d ? doneCounts(dayEntries, d.sets) : {};
  const progress = !(plan && d && dayIndex >= 0) ? undefined : swaps?.length ? slotProgress(planDay, swaps, d.session.rowAdjust, d.sets) : dayProgress(dayEntries, (id) => counted[id] ?? 0);
  // Working exercises with a set logged (a warm up too) that are not finished yet.
  const started = progress && d ? startedCount(dayEntries, counted, (id) => d.sets.some((x) => x.exerciseId === id)) : 0;
  const plannedOf = (id: string) => dayEntries.find((e) => e.exerciseId === id && !e.warmup)?.sets;
  // What is up next: only while this workout's plan is still the active one (never another plan).
  const state = planLive.data;
  const resolved = schedule.data?.resolved;
  // Every day left is resting: the day Today offers under "Train anyway", with when it is ready.
  const nextIndex = resolved ? resolved.dayIndex ?? resolved.anywayIndex : undefined;
  // PLAN 3.6j (A5): or a build of the same plan family chosen mid workout: the plan in use says what is next.
  const livePlan = plan && state && samePlanFamily(state.planId, plan.id) ? planById(state.planId) : undefined;
  const nextDay = livePlan && dayIndex >= 0 && nextIndex !== undefined ? livePlan.days[nextIndex] : undefined;
  const resting = resolved?.dayIndex === null ? restingWords(resolved, Date.now()) : null;
  const pickNext = async (i: number) => {
    try {
      await pickFinishNextDay(sessionId, i);
      setChangeFailed(false);
    } catch {
      setChangeFailed(true);
    }
  };

  return {
    detail,
    d,
    unit: detail.data?.unit ?? 'lb',
    earned: detail.data?.earned,
    progress,
    started,
    plannedOf,
    dayIndex,
    nextIndex,
    nextDay,
    resting,
    livePlan,
    state,
    changeFailed,
    pickNext,
  };
}

export type FinishData = ReturnType<typeof useFinishData>;
