// The History calendar's month (PLAN 7.1, SPEC 8.5 "calendar dots", 17.1). Pure. Monday first, on
// the phone's own clock: a workout or run belongs to the day it was STARTED (11:58 PM is that day).
// Always six rows of seven, so changing month never moves the list under it. Day marks only: no day
// streaks anywhere (streaks are weeks, SPEC 17.1).
import { dayKey } from './dayKey';

/** A month: its year and its 0 based month (January is 0), as Date uses them. */
export type MonthId = { year: number; month: number };

export type CalendarDay = {
  /** YYYY-MM-DD, local. */
  key: string;
  day: number;
  /** Belongs to the month shown (the leading and trailing days of the next and last month do not). */
  inMonth: boolean;
  today: boolean;
  /** A counted workout was started this day (lib/streak countsAsWorkout, checked by the caller). */
  workout: boolean;
  /** A measured run was started this day (lib/run measurableRuns, checked by the caller). */
  run: boolean;
};

export type CalendarMonth = { id: MonthId; title: string; weeks: CalendarDay[][] };

export const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export const monthOf = (t: number): MonthId => {
  const d = new Date(t);
  return { year: d.getFullYear(), month: d.getMonth() };
};

/** The month `n` months after `id` (negative: before). */
export function shiftMonth(id: MonthId, n: number): MonthId {
  const d = new Date(id.year, id.month + n, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** -1, 0 or 1: `a` is before, the same as or after `b`. */
export const compareMonths = (a: MonthId, b: MonthId): number => Math.sign(a.year * 12 + a.month - (b.year * 12 + b.month));

/** The days with a counted workout and with a measured run, by their start time. */
export function dayMarks(workoutStarts: readonly number[], runStarts: readonly number[]): { workouts: Set<string>; runs: Set<string> } {
  return { workouts: new Set(workoutStarts.map((t) => dayKey(new Date(t)))), runs: new Set(runStarts.map((t) => dayKey(new Date(t)))) };
}

/** The grid of `id`: six Monday to Sunday weeks, the 1st in the first one. `now` marks today. */
export function calendarMonth(id: MonthId, marks: { workouts: ReadonlySet<string>; runs: ReadonlySet<string> }, now: number): CalendarMonth {
  const first = new Date(id.year, id.month, 1);
  const back = (first.getDay() + 6) % 7;
  const todayKey = dayKey(new Date(now));
  const weeks: CalendarDay[][] = [];
  for (let w = 0; w < 6; w++) {
    const week: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      // Built from the date parts, never by adding hours: a daylight saving day is still one day.
      const d = new Date(id.year, id.month, 1 - back + w * 7 + i);
      const key = dayKey(d);
      week.push({ key, day: d.getDate(), inMonth: d.getMonth() === id.month, today: key === todayKey, workout: marks.workouts.has(key), run: marks.runs.has(key) });
    }
    weeks.push(week);
  }
  const title = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return { id, title, weeks };
}

/** "Tuesday, December 15: a workout and a run" (the day's spoken name). */
export function daySentence(d: CalendarDay): string {
  const real = new Date(Number(d.key.slice(0, 4)), Number(d.key.slice(5, 7)) - 1, d.day);
  const name = real.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const what = d.workout && d.run ? 'a workout and a run' : d.workout ? 'a workout' : d.run ? 'a run' : 'nothing logged';
  return `${name}: ${what}`;
}
