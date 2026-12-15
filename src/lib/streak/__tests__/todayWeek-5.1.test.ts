// PLAN 5.1: the weekly goal ring on Today reads todayWeek, built from the finish rules (weekCount,
// weekFraction, weekStreak). Every state Today shows, the Monday boundary and a daylight saving week.
import { afterEach, describe, expect, it } from 'vitest';
import { todayWeek, weekCount, weekStreak, weekWords, type WorkoutFact } from '..';

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});
const zone = (tz: string) => {
  process.env.TZ = tz;
};

let k = 0;
function at(y: number, m: number, d: number, h = 18, min = 0, extra: Partial<WorkoutFact> = {}): WorkoutFact {
  const startedAt = new Date(y, m - 1, d, h, min).getTime();
  return { id: `t${++k}`, startedAt, endedAt: startedAt + 50 * 60_000, imported: false, workSets: 10, liftedLb: 0, ...extra };
}
const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
// Mon Dec 7 2026 to Sun Dec 13 2026 is "this week"; now is Sunday Dec 13 at noon.
const NOW = () => local(2026, 12, 13);
/** `n` workouts in the week starting on the Monday `weeksBack` weeks before Dec 7. */
const week = (weeksBack: number, n: number) => Array.from({ length: n }, (_, i) => at(2026, 12, 7 - 7 * weeksBack + i, 9));

describe('todayWeek: the states Today shows', () => {
  it('a brand new user: 0 of the goal (3 when no plan), no streak, nothing more said', () => {
    zone('Europe/Paris');
    const v = todayWeek([], NOW(), 3);
    expect(v).toMatchObject({ count: 0, goal: 3, complete: false, fraction: 0, streak: 0, headline: '0 of 3 this week', detail: null });
    expect(v.sentence).toBe('0 of 3 workouts this week.');
  });

  it('2 of 3: the ring two thirds full, no streak yet', () => {
    zone('Europe/Paris');
    const v = todayWeek(week(0, 2), NOW(), 3);
    expect(v).toMatchObject({ count: 2, goal: 3, complete: false, streak: 0, headline: '2 of 3 this week', detail: null });
    expect(v.fraction).toBeCloseTo(2 / 3);
  });

  it('goal met: 3 of 3, full, week complete, and the week going on starts a 1 week streak', () => {
    zone('Europe/Paris');
    const v = todayWeek(week(0, 3), NOW(), 3);
    expect(v).toMatchObject({ count: 3, complete: true, fraction: 1, streak: 1, headline: '3 of 3 this week', detail: 'Week complete · 1 week streak' });
    expect(v.sentence).toBe('3 of 3 workouts this week. Week complete. 1 week streak.');
  });

  it('past the goal: never "4 of 3", the count and "Goal of 3 met"; the ring stays full', () => {
    zone('Europe/Paris');
    const v = todayWeek(week(0, 4), NOW(), 3);
    expect(v.headline).toBe('4 workouts this week');
    expect(v.headline).not.toMatch(/of 3/);
    expect(v).toMatchObject({ fraction: 1, complete: true, detail: 'Goal of 3 met · 1 week streak' });
    expect(v.sentence).toBe('4 workouts this week, goal of 3 met. 1 week streak.');
    // The finish ring reads the same words (issue 25: a goal of 2 with 3 workouts).
    const words = weekWords({ count: 3, goal: 2, complete: true });
    expect(words).toMatchObject({ over: true, headline: '3 workouts this week', done: 'Goal of 2 met', beside: 'workouts', spoken: '3 workouts this week, goal of 2 met.' });
    expect(words.headline).not.toMatch(/of 2/);
    expect(weekWords({ count: 2, goal: 2, complete: true })).toMatchObject({ over: false, headline: '2 of 2 this week', done: 'Week complete', beside: 'of 2' });
  });

  it('mid streak with this week not done yet: the streak from the weeks before still shows (not broken)', () => {
    zone('Europe/Paris');
    const facts = [...week(4, 3), ...week(3, 3), ...week(2, 3), ...week(1, 3), ...week(0, 1)];
    const v = todayWeek(facts, NOW(), 3);
    expect(v).toMatchObject({ count: 1, complete: false, streak: 4, headline: '1 of 3 this week', detail: '4 week streak' });
    expect(v.sentence).toBe('1 of 3 workouts this week. 4 week streak.');
    // The same history once this week reaches the goal: 5 weeks.
    expect(todayWeek([...facts, ...week(0, 3).map((f) => ({ ...f, id: `${f.id}b` }))], NOW(), 3).streak).toBe(5);
  });

  it('a missed week ends the streak; rest days inside a week never do', () => {
    zone('Europe/Paris');
    expect(todayWeek([...week(3, 3), ...week(1, 3)], NOW(), 3).streak).toBe(1);
    // Three workouts on Monday, Friday and Sunday of last week: rest days between them.
    const spread = [at(2026, 11, 30), at(2026, 12, 4), at(2026, 12, 6, 20)];
    expect(todayWeek(spread, NOW(), 3).streak).toBe(1);
  });

  it('the plan goal is used as given (4 a week), 1 workout is singular', () => {
    zone('Europe/Paris');
    expect(todayWeek(week(0, 1), NOW(), 4).headline).toBe('1 of 4 this week');
    expect(todayWeek(week(0, 2), NOW(), 1).headline).toBe('2 workouts this week');
    expect(todayWeek([at(2026, 12, 8), at(2026, 12, 9)], NOW(), 1).detail).toBe('Goal of 1 met · 1 week streak');
  });

  it('only counted workouts: imported, unfinished and warm up only workouts never fill the ring', () => {
    zone('Europe/Paris');
    const facts = [at(2026, 12, 8, 9, 0, { imported: true }), at(2026, 12, 9, 9, 0, { endedAt: undefined }), at(2026, 12, 10, 9, 0, { workSets: 0 }), at(2026, 12, 11)];
    expect(todayWeek(facts, NOW(), 3)).toMatchObject({ count: 1, headline: '1 of 3 this week' });
  });

  it('agrees with the finish screen rules for the same history', () => {
    zone('America/New_York');
    const facts = [...week(2, 3), ...week(1, 4), ...week(0, 2)];
    const v = todayWeek(facts, NOW(), 3);
    expect({ count: v.count, goal: v.goal, complete: v.complete }).toEqual(weekCount(facts, NOW(), 3));
    expect(v.streak).toBe(weekStreak(facts, NOW(), 3));
  });
});

describe('todayWeek: week boundaries on the phone clock', () => {
  it('Sunday 11:59 PM is this week, Monday 00:00 starts a new week at 0', () => {
    zone('Europe/Paris');
    const sunday = [at(2026, 12, 13, 23, 59)];
    expect(todayWeek(sunday, local(2026, 12, 13, 23, 59), 3).count).toBe(1);
    expect(todayWeek(sunday, local(2026, 12, 14, 0, 0), 3).count).toBe(0);
    // A workout started Sunday 11:50 PM is Sunday's, even read on Monday morning.
    expect(todayWeek(sunday, local(2026, 12, 14, 7), 3).headline).toBe('0 of 3 this week');
  });

  it('on a new Monday, last week complete keeps the streak alive at 0 this week', () => {
    zone('Asia/Tokyo');
    const v = todayWeek(week(0, 3), local(2026, 12, 14, 0, 1), 3);
    expect(v).toMatchObject({ count: 0, streak: 1, detail: '1 week streak' });
  });

  it('a daylight saving week (Europe, Mar 29 2027) is one week: Monday to Monday local', () => {
    zone('Europe/Paris');
    // Mon Mar 22 to Sun Mar 28 2027 holds the 2:00 AM jump on Sunday Mar 28.
    const facts = [at(2027, 3, 22, 0, 10), at(2027, 3, 25), at(2027, 3, 28, 23, 30)];
    expect(todayWeek(facts, local(2027, 3, 28, 12), 3)).toMatchObject({ count: 3, complete: true, streak: 1 });
    expect(todayWeek(facts, local(2027, 3, 29, 0, 5), 3)).toMatchObject({ count: 0, streak: 1 });
  });

  it('a daylight saving week in the US fall back (Nov 1 2026) keeps its Sunday night workout', () => {
    zone('America/Los_Angeles');
    // Mon Oct 26 to Sun Nov 1 2026; clocks fall back Sunday Nov 1 at 2:00 AM.
    const facts = [at(2026, 10, 26), at(2026, 10, 29), at(2026, 11, 1, 23, 45)];
    expect(todayWeek(facts, local(2026, 11, 1, 23, 50), 3)).toMatchObject({ count: 3, streak: 1 });
    expect(todayWeek(facts, local(2026, 11, 2, 0, 0), 3)).toMatchObject({ count: 0, streak: 1 });
  });
});

describe('fillFrom: the ring fills once, only upward', () => {
  it('never shown: from empty when there is something to fill', async () => {
    const { fillFrom } = await import('..');
    expect(fillFrom(null, 2 / 3)).toBe(0);
    expect(fillFrom(null, 0)).toBeUndefined();
  });
  it('up by one after a workout: from the last value; the same value or lower: at once', async () => {
    const { fillFrom } = await import('..');
    expect(fillFrom(1 / 3, 2 / 3)).toBeCloseTo(1 / 3);
    expect(fillFrom(2 / 3, 2 / 3)).toBeUndefined();
    expect(fillFrom(1, 0)).toBeUndefined();
    expect(fillFrom(Number.NaN, 1)).toBe(0);
  });
});
