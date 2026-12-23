import { useEffect } from 'react';
import { logQueue } from '../../lib/logQueue';
import { failedRows, retryFailed } from './rowLog';

/** What a Log whose write did not land says: as it fails, and on return after the app was closed. */
export const NOT_SAVED_SET = 'Could not save that set';

/** Workouts already checked in this run of the app. */
const checked = new Set<string>();

/**
 * TF1 (bughunt 1223-1229 #2): the app was closed (an iOS kill) after a Log was stored and before its
 * set was written. On return its row is an ordinary row to do (never shown as saved); the first time
 * the workout opens in this run the person is told once, in the words of a failed Log, and Try again
 * saves exactly what was checked (retryFailed, as the Finish sheet does).
 */
export function useUnsavedOnReturn(sessionId: string, notice: (text: string, retry?: () => void) => void): void {
  useEffect(() => {
    if (!sessionId || checked.has(sessionId)) return;
    let live = true;
    const retry = () => void retryFailed(sessionId).then((ok) => !ok && live && notice(NOT_SAVED_SET, retry));
    failedRows(sessionId).then(
      (rows) => {
        if (!live || checked.has(sessionId)) return;
        checked.add(sessionId);
        if (rows.length && !logQueue.closed(sessionId)) notice(NOT_SAVED_SET, retry);
      },
      () => undefined,
    );
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);
}
