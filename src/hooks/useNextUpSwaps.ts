// PLAN G1c (docs/gym-check-g1.md, G1c 4): what this gym swaps in the day up next, said on Today.
// No new swap code: the day as Start would begin it at a gym with everything (the plan's exercises
// and the "always use" picks) goes through the switch preview's own function, workoutAtGym, exactly
// as a workout in progress would when it switches here. Shown only when that lands on the very same
// exercises Start begins with (adaptedPlanDay); anything else says nothing rather than a guess.
import { useMemo } from 'react';
import { workoutAtGym } from '../db/gymSwitch';
import { adaptedPlanDay } from '../db/planAdapt';
import type { Gym, Session } from '../db/types';
import { changeWords, type SwitchChange } from '../lib/gymSwitch';
import { exerciseNameOf } from '../data/importMatch';
import { dayWorkout } from '../lib/planWorkout';
import { dayIdOf, type Plan } from '../lib/plans';
import { trimmedPlan, type DayTrim } from '../lib/timeBudget';

type DayAt = { plan: Plan; dayIndex: number; weekIndex: number; gym: Gym; always: Readonly<Record<string, string>>; trim?: DayTrim | null; /** Go easy on, as Start reads it. */ easyOn?: readonly string[] | undefined; /** Their never list, the same. */ never?: readonly string[] | undefined };

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The changes the switch preview would show for this day at this gym; [] when none; null when not sure. */
export function nextUpSwaps({ plan, dayIndex, weekIndex, gym, always, trim, easyOn, never }: DayAt): SwitchChange[] | null {
  const day = plan.days[dayIndex];
  if (!day) return null;
  const started = adaptedPlanDay(plan, dayIndex, weekIndex, gym, { ...always }, easyOn, never);
  // Before the gym's gear: the plan's own exercise in each slot the gear changed, the picks kept.
  const picks = started.swaps.filter((s) => s.always);
  const geared = new Map(started.swaps.filter((s) => !s.always).map((s) => [s.current, s.slot]));
  const exerciseIds = started.exerciseIds.map((id) => geared.get(id) ?? id);
  const session: Session = { id: 'next-up', gymId: gym.id, planId: plan.id, dayId: dayIdOf(day), weekIndex, startedAt: 0, imported: false, exerciseIds, swaps: picks };
  const moved = workoutAtGym(session, [], gym, easyOn, never);
  if (!same(moved.state.exerciseIds, started.exerciseIds)) return null;
  if (!trim) return moved.changes;
  // A shortened day: only what is still in it once trimmed (Start trims after it adapts).
  const kept = new Set(dayWorkout(trimmedPlan(plan, dayIndex, trim, weekIndex), dayIndex, weekIndex).map((e) => e.exerciseId));
  const slotOf = (id: string) => picks.find((s) => s.current === id)?.slot ?? id;
  return moved.changes.filter((c) => kept.has(slotOf(c.kind === 'swap' || c.kind === 'back' ? c.from : c.id)));
}

/** Today's lines for nextUpSwaps, in the switch preview's words; null until everything is read or when not sure. */
export function useNextUpSwaps(at: Partial<DayAt>): { title: string; line: string }[] | null {
  const { plan, dayIndex, weekIndex, gym, always, trim, easyOn, never } = at;
  return useMemo(() => {
    if (!plan || dayIndex === undefined || weekIndex === undefined || !gym || !always) return null;
    return nextUpSwaps({ plan, dayIndex, weekIndex, gym, always, trim, easyOn, never })?.map((c) => changeWords(c, (id) => exerciseNameOf(id) ?? id)) ?? null;
  }, [plan, dayIndex, weekIndex, gym, always, trim, easyOn, never]);
}

export type SwapLine = { title: string; line: string };

/**
 * What Today shows of the swap lines (orchestrator decision, Dec 14, so Start stays on the first
 * screen on an iPhone SE): the first swap as it is, then "and N more" when there are more. The full
 * list is what Preview and the switch preview show; null when there is nothing to say.
 */
export function swapSummary(lines: readonly SwapLine[] | null | undefined): { first: SwapLine; more: string | null } | null {
  if (!lines?.length) return null;
  const rest = lines.length - 1;
  return { first: lines[0]!, more: rest > 0 ? `and ${rest} more` : null };
}
