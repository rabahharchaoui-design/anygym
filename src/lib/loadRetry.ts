// PLAN R1 (1): what Try again does after a screen's file could not load. Reloading the page is the
// sure way back (WebKit keeps a failed module for the life of the page), but a reload must never
// happen while a workout or a run is active: then the file is asked for again in place.
import { shouldApplyUpdateNow, type Activity } from './pwaUpdate';

export type RetryWay = 'reload' | 'in-place';

/** How long Try again waits for the workout's writes in flight before a reload (they take milliseconds). */
export const WRITES_WAIT_MS = 3000;

/**
 * Reload only with signal and nothing active; an unreadable activity counts as active. TF1: once a new
 * version took over (`filesGone`), asking again in place can never work, and the new version answers
 * a reload with no signal too: the page reloads unless a run is on (a workout is saved as it goes and
 * comes back as it was, golden 7; a run or its countdown lives in memory).
 */
export function retryWay(online: boolean, activity: Activity | null, filesGone = false): RetryWay {
  if (filesGone && activity && !activity.run) return 'reload';
  if (!online || !activity) return 'in-place';
  return shouldApplyUpdateNow(activity.workout, activity.run) ? 'reload' : 'in-place';
}

/**
 * Asks for the activity at the moment of the tap, then reloads or retries in place. TF1 follow-up
 * (Codex bug hunt Dec 23 23:36, item 3): a reload throws away what exists only in memory, such as an
 * Edit set whose journal entry is not stored yet, so it first waits for the writes in flight
 * (`writesLanded`, bounded by its caller). One still running, or one that failed: no reload, the
 * screen asks again in place (its message with Try again comes back), and the next tap checks again.
 */
export async function retryLoad(
  online: boolean,
  checkActivity: () => Promise<Activity>,
  reload: () => void,
  inPlace: () => void,
  filesGone = false,
  writesLanded: () => Promise<boolean> = async () => true,
): Promise<RetryWay> {
  let activity: Activity | null = null;
  if (online || filesGone) {
    try {
      activity = await checkActivity();
    } catch {
      activity = null;
    }
  }
  let way = retryWay(online, activity, filesGone);
  if (way === 'reload' && !(await writesLanded().catch(() => false))) way = 'in-place';
  // No await between the last check and the reload: no tap can start a write in between.
  if (way === 'reload') reload();
  else inPlace();
  return way;
}
