// PLAN R1 (1): what Try again does after a screen's file could not load. Reloading the page is the
// sure way back (WebKit keeps a failed module for the life of the page), but a reload must never
// happen while a workout or a run is active: then the file is asked for again in place.
import { shouldApplyUpdateNow, type Activity } from './pwaUpdate';

export type RetryWay = 'reload' | 'in-place';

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

/** Asks for the activity at the moment of the tap, then reloads or retries in place. */
export async function retryLoad(
  online: boolean,
  checkActivity: () => Promise<Activity>,
  reload: () => void,
  inPlace: () => void,
  filesGone = false,
): Promise<RetryWay> {
  let activity: Activity | null = null;
  if (online || filesGone) {
    try {
      activity = await checkActivity();
    } catch {
      activity = null;
    }
  }
  const way = retryWay(online, activity, filesGone);
  if (way === 'reload') reload();
  else inPlace();
  return way;
}
