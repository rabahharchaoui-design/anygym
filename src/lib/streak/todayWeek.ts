// The weekly goal ring on Today (PLAN 5.1, SPEC 17): this week's count against the goal and the
// weekly streak, with the words Today shows. Pure, built only from weekCount, weekFraction and
// weekStreak (the finish screen's own rules), so Today and the finish ring never disagree. A week
// past its goal never reads "4 of 3": it says the count and that the goal was met.
import type { WorkoutFact } from './types';
import { weekCount, weekFraction } from './week';
import { weekStreak } from './streak';

export type TodayWeek = {
  count: number;
  goal: number;
  complete: boolean;
  /** How full the ring is, 0 to 1 (full at or past the goal). */
  fraction: number;
  /** Weeks in a row reaching the goal; still alive while this week has not yet reached it. */
  streak: number;
  /** The big line: "2 of 3 this week", or "4 workouts this week" past the goal. */
  headline: string;
  /** The small line, or null when there is nothing true to add (no streak and the week not done). */
  detail: string | null;
  /** The one sentence VoiceOver reads. */
  sentence: string;
};

const workouts = (n: number) => (n === 1 ? '1 workout' : `${n} workouts`);
const streakWords = (weeks: number) => `${weeks} week streak`;

/** This week (the week of `now`) on Today: the count, the ring's fill, the streak and their words. */
export function todayWeek(facts: readonly WorkoutFact[], now: number, goal: number): TodayWeek {
  const week = weekCount(facts, now, goal);
  const streak = weekStreak(facts, now, goal);
  const over = week.count > week.goal;
  const headline = over ? `${workouts(week.count)} this week` : `${week.count} of ${week.goal} this week`;
  const done = over ? `Goal of ${week.goal} met` : week.complete ? 'Week complete' : null;
  const parts = [done, streak >= 1 ? streakWords(streak) : null].filter((p): p is string => p !== null);
  const spoken = over ? `${workouts(week.count)} this week, goal of ${week.goal} met.` : `${week.count} of ${week.goal} workouts this week.`;
  const sentence = [spoken, week.complete && !over ? 'Week complete.' : null, streak >= 1 ? `${streakWords(streak)}.` : null].filter(Boolean).join(' ');
  return { ...week, fraction: weekFraction(week), streak, headline, detail: parts.length ? parts.join(' · ') : null, sentence };
}

/**
 * Where Today's ring fills on from (PLAN 5.1): once, only when the fill went up since the value it
 * last showed (`seen`, null: never shown, so from empty). The same value, a new week or an Undo that
 * lowered it: undefined, the end state at once (a ring never animates down).
 */
export function fillFrom(seen: number | null, fraction: number): number | undefined {
  const last = seen !== null && Number.isFinite(seen) ? Math.max(0, Math.min(1, seen)) : 0;
  return fraction > last ? last : undefined;
}
