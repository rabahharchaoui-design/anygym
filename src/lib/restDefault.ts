// The default rest (PLAN 7.2, SPEC 8.7 "rest timer defaults"): the rest after a set when neither the
// person (per exercise), the plan nor the coach gives one. Pure. Saved on the profile (db/restDefault.ts).
import type { WorkoutEntry } from './planWorkout';

/** What the app always used (lib/plans.ts DEFAULT_PLAN_REST_SEC), until the person picks another. */
export const REST_DEFAULT_SEC = 90;
export const REST_DEFAULT_MIN = 30;
export const REST_DEFAULT_MAX = 300;
export const REST_DEFAULT_STEP = 30;

/** A choice the setting offers: 30 s to 5 min in 30 s steps. */
export function validRestDefault(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= REST_DEFAULT_MIN && v <= REST_DEFAULT_MAX && v % REST_DEFAULT_STEP === 0;
}

/** The saved choice, else 90 s (also for a damaged value). */
export function restDefaultOf(saved: unknown): number {
  return validRestDefault(saved) ? saved : REST_DEFAULT_SEC;
}

/** "1:30", "2:00", "0:30": the choice in words a clock reads. */
export function restClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * A workout row with the default rest in place of the app's built in 90 s. Only a row whose rest
 * nobody stated: the plan's or Quick's own rest (`statedRest`) wins, a row with no rest (0: a lone
 * hold, a finisher, a plan's 0) keeps none. The coach and a per exercise choice are read on top of this.
 */
export function withRestDefault(e: WorkoutEntry, restDefault: number): WorkoutEntry {
  if (e.statedRest !== undefined || e.finisher || e.restSec <= 0 || e.restSec === restDefault) return e;
  return { ...e, restSec: restDefault };
}

/**
 * The rest a workout row gets before any per exercise choice (PLAN 3.8, SPEC 15): the plan's stated
 * rest (also a warm up, finisher or stretch row's own), else the coach's for the goal and the kind of
 * lift, else the row's rest (the default, through withRestDefault). undefined: not a row of this workout.
 */
export function planRestFor(e: WorkoutEntry | undefined, coach: number | null): number | undefined {
  if (!e) return undefined;
  if (e.statedRest !== undefined || e.warmup || e.finisher || e.mobility) return e.restSec;
  return coach ?? e.restSec;
}
