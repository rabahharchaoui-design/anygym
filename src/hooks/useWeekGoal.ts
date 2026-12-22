// PLAN 5.1: the weekly goal ring on Today. The same facts and goal the finish ring reads
// (db/finishEarned.ts badgeContext: every saved workout, the active plan's days a week or 3),
// turned into Today's words by lib/streak todayWeek. Its own live read, after the database is open,
// so Today's first paint never waits on it (the ring's slot keeps its size while it loads).
import { badgeContext } from '../db/finishEarned';
import { db } from '../db/schema';
import { todayWeek, type TodayWeek } from '../lib/streak';
import { useLive, type Live } from './useLive';

export function useWeekGoal(dbOpen: boolean): Live<TodayWeek | null> {
  return useLive(async () => {
    if (!dbOpen) return null;
    const ctx = await badgeContext(db);
    return todayWeek(ctx.facts, Date.now(), ctx.goal);
  }, [dbOpen], dbOpen ? { key: 'today.week', refreshAfterMs: 60_000 } : undefined);
}
