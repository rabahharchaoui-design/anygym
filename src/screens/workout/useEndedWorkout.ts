import { useEffect, useRef, useState } from 'react';
import { logQueue } from '../../lib/logQueue';
import { whenVisible } from '../../ui/afterPaint';
import { endedText, settleEnded } from './endedUnsaved';
import type { Workout } from './useWorkout';

/**
 * The workout is over (finished or discarded in another tab, or a stale link): `leave` once this screen
 * may go to Today, with what Today says when a set checked here is not in it. Until then the screen
 * stays as it was, also while the page is hidden with something to say (`show`; nothing for a workout that was never open here), and no new ✓ starts.
 */
export function useEndedWorkout(w: Workout, sessionId: string, over: boolean): { leave: { toast: string } | null | undefined; show: boolean } {
  const [leave, setLeave] = useState<{ toast: string } | null | undefined>(undefined);
  const open = useRef(false);
  if (w.ready && !w.sessionMissing) open.current = true;
  const gone = !w.session;
  useEffect(() => {
    if (!over) {
      setLeave(undefined);
      return;
    }
    let live = true;
    let stop = () => {};
    logQueue.close(sessionId);
    void settleEnded(sessionId).then((n) => {
      if (!live) return;
      const toast = endedText(n, gone);
      if (toast) stop = whenVisible(() => setLeave({ toast }));
      else setLeave(null);
    });
    return () => {
      live = false;
      stop();
      logQueue.reopen(sessionId); // Undo of that Finish opens the workout again
    };
  }, [over, sessionId, gone]);
  return { leave: over ? leave : undefined, show: open.current && !gone };
}
