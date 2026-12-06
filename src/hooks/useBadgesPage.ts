import { badgeContext } from '../db/finishEarned';
import { listBadges } from '../db/badges';
import { db } from '../db/schema';
import { badgeProgress } from '../lib/badges/progress';
import { useLive } from './useLive';

/** The Badges page's read (PLAN M18c): what is earned, and every entry's progress line from lib/badges/progress.ts. */
export function useBadgesPage() {
  return useLive(
    () =>
      db.transaction('r', [db.badges, db.sessions, db.sets, db.gyms, db.runs, db.planState], async () => {
        const [owned, context] = await Promise.all([listBadges(), badgeContext(db)]);
        return { owned, entries: badgeProgress(owned, context.facts, context.goal, Date.now()) };
      }),
    [],
  );
}
