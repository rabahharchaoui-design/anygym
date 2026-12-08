// Discard on Today's resume card (PLAN 3.5g), with Undo (SPEC 13.1). PLAN SV3: refused with plain
// words while a set of the workout is still saving or did not save; Undo says it worked only once the
// workout and its drafts are stored, and a failed Undo says so and offers Try again.
import type { Dispatch, SetStateAction } from 'react';
import { discardBlocker, discardWorkout } from '../../hooks/discardWorkout';
import { useTapGuard } from '../../hooks/useTapGuard';
import { STILL_SAVING } from '../../lib/logQueue';
import { undoToast, type ToastMessage } from '../../ui/Toast';

export const NOT_SAVED_YET = 'A set did not save. Open the workout to try again.';
const HAS_SETS = 'Could not discard it. It has sets now.';

type SetToast = Dispatch<SetStateAction<ToastMessage | null>>;

export function useDiscard(sessionId: string | undefined, setToast: SetToast) {
  return useTapGuard(async () => {
    if (!sessionId) return;
    try {
      const d = await discardWorkout(sessionId);
      if (!d) {
        const why = await discardBlocker(sessionId);
        return setToast({ id: Date.now(), text: why === 'saving' ? STILL_SAVING : why === 'failed' ? NOT_SAVED_YET : HAS_SETS });
      }
      let undoing = false;
      const undo = () => {
        if (undoing) return;
        undoing = true;
        setToast(null);
        d.undo()
          .then((ok) => !ok && setToast({ id: Date.now(), text: 'Could not undo. Another workout is in progress.' }))
          .catch(() => setToast({ id: Date.now(), text: 'Could not undo that.', action: { label: 'Try again', onPress: undo } }))
          .finally(() => (undoing = false));
      };
      setToast(undoToast(Date.now(), 'Empty workout discarded', undo));
    } catch {
      setToast({ id: Date.now(), text: 'Could not discard it. Try again.' });
    }
  });
}
