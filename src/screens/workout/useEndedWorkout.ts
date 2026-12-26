import { useEffect, useRef, useState } from 'react';
import { logQueue } from '../../lib/logQueue';
import { openedAgain, tellEnded } from './endedUnsaved';
import type { Workout } from './useWorkout';

/**
 * The workout is over (finished or discarded in another tab, or a stale link): `leave` once this screen
 * may go to Today. A set checked here that is not in it is told there (tellEnded), also when the lifter
 * left this screen first. Until then the screen stays as it was (`show`; nothing for a workout that was
 * never open here), and no new ✓ and no Finish starts.
 */
export function useEndedWorkout(w: Workout, sessionId: string, over: boolean): { leave: boolean; show: boolean } {
  const [leave, setLeave] = useState(false);
  const open = useRef(false);
  const active = w.ready && !w.sessionMissing;
  if (active) open.current = true;
  useEffect(() => {
    if (active) openedAgain(sessionId);
  }, [active, sessionId]);
  useEffect(() => {
    if (!over) {
      setLeave(false);
      return;
    }
    let live = true;
    logQueue.close(sessionId);
    void tellEnded(sessionId).then(() => live && setLeave(true));
    return () => {
      live = false;
      logQueue.reopen(sessionId); // Undo of that Finish opens the workout again
    };
  }, [over, sessionId]);
  return { leave: over && leave, show: open.current && !!w.session };
}
