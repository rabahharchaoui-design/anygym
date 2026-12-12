// Start after "Preview" (PLAN 3.5f): the plan day starts exactly as Today's Start starts it (the
// gym's adapt, a lighter week, the time picked), then only what the person changed on the deck is
// applied: each swap, and each move hidden with nothing to put in its place.
import { db } from '../../db/schema';
import { swapExercise } from '../../db/swaps';
import type { Session } from '../../db/types';
import { getActiveSession, removeExercise, startPlanDayInTransaction } from '../../db/workouts';
import type { PlanPart, QuickItem } from '../../lib/quick';
import { saveFreeingRoom } from '../../lib/storageFull';
import { applyLighterWeek } from './coachStart';
import { applyNextStart } from './startBudget';

export type PreviewChanges = {
  /** The deck as it ended (a card whose id differs from its origin was swapped). */
  items: readonly QuickItem[];
  /** The exercises (as the workout starts them) hidden with no replacement. */
  removed: readonly string[];
};

/**
 * A workout already in progress is returned untouched (nothing of the preview is applied to it).
 * `notShortened` (PLAN SV5, C): the time picked could not be applied; the workout starts in full.
 */
export async function startPreviewedDay(gymId: string, part: Pick<PlanPart, 'planId' | 'dayIndex'>, changes: PreviewChanges, notShortened?: () => void): Promise<Session> {
  // Open bug Dec 13 (Grok pwa 1212-1754): a full phone frees the picture cache once and runs the WHOLE
  // start again as a fresh transaction (rolled back by the failure). Inside it nothing retries on its
  // own: a retry inside would join the failed transaction and the first Start tap would fail.
  let shortenFailed = false;
  const session = await saveFreeingRoom(() => {
    shortenFailed = false;
    return db.transaction('rw', db.tables, async () => {
      const before = await getActiveSession();
      if (before) return before;
      const session = await startPlanDayInTransaction(gymId, part.planId, part.dayIndex);
      await applyLighterWeek(session).catch(() => 0);
      await applyNextStart(session, (await db.sets.where('sessionId').equals(session.id).count()) > 0).catch(() => (shortenFailed = true));
      const now = () => db.sessions.get(session.id);
      for (const it of changes.items) {
        if (it.id === it.origin) continue;
        // Only a move still in the workout (the time picked may have cut it).
        if ((await now())?.exerciseIds?.includes(it.origin)) await swapExercise(session.id, it.origin, it.id);
      }
      for (const id of changes.removed) if ((await now())?.exerciseIds?.includes(id)) await removeExercise(session.id, id);
      return (await now()) ?? session;
    });
  });
  // Told only about the attempt that was kept (a rolled back first attempt says nothing).
  if (shortenFailed) notShortened?.();
  return session;
}
