import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { WorkoutSet } from '../../db/types';
import type { DeleteUndo } from '../../lib/deleteUndo';
import { UNDO_MS } from '../../lib/undoQueue';
import { isUndoToast, type ToastMessage } from '../../ui/Toast';
import { giveBackHeld, ownedDeletes } from './sessionRecovery';
import { toastOf } from './workoutToast';

type Offer = { ids: readonly string[]; tokens: readonly (string | undefined)[]; toast: ToastMessage };
type Deps = {
  sessionId: string;
  deletes: DeleteUndo<WorkoutSet>;
  restore: (id: string) => void;
  toast: ToastMessage | null;
  setToast: Dispatch<SetStateAction<ToastMessage | null>>;
};

/**
 * A question at Finish holds the sets still in their Undo window while it is open. When the workout goes on,
 * those sets are ordinary deletes again and the newest one's Undo is offered again for its usual 5 s: an
 * exercise removed with its sets by its own toast (it knows the exercise's place). Another toast still up (a
 * newer Undo, or why a Discard was refused) is never replaced: the offer follows it, the window running on.
 */
export function useOfferAgain({ sessionId, deletes, restore, toast, setToast }: Deps) {
  /** Removed exercises: their toast, and which deletions it undoes. */
  const groups = useRef<Offer[]>([]);
  /** Sets whose Undo is still to be offered. `follows`: another toast was up, so this waits until none is. */
  const [waiting, setWaiting] = useState<{ ids: readonly string[]; follows: boolean } | null>(null);
  const tokensNow = (ids: readonly string[]) => ids.map((id) => ownedDeletes(sessionId).get(id));
  const offered = (ids: readonly string[], toast: ToastMessage) => void groups.current.push({ ids, tokens: tokensNow(ids), toast });

  /** `given`: sets an answer gave back already (giveBackHeld), when it then could not be carried out. */
  const offerAgain = (given?: readonly string[]) => {
    void (given ? Promise.resolve(given) : giveBackHeld(sessionId)).then((ids) => {
      if (!ids.length) return;
      // Long enough for one toast to end and this one to follow it, and never without an end.
      deletes.release(ids, 2 * UNDO_MS + 1000);
      setWaiting({ ids, follows: false });
    });
  };

  useEffect(() => {
    if (!waiting) return;
    const last = waiting.ids.at(-1)!;
    const group = groups.current.find((g) => g.ids.includes(last) && tokensNow(g.ids).every((t, i) => t === g.tokens[i]));
    const next = group?.toast ?? toastOf('Set deleted', { label: 'Undo', onPress: () => restore(last) });
    const own = !waiting.follows && (group ? toast?.id === next.id : isUndoToast(toast) && toast?.text === next.text);
    if (toast && !own) {
      if (!waiting.follows) setWaiting({ ...waiting, follows: true });
      return;
    }
    setWaiting(null);
    // Its window ended meanwhile, or a new question holds it (that one offers it again).
    if (!deletes.canUndo(last) || deletes.unresolved().includes(last)) return;
    deletes.release(waiting.ids, UNDO_MS + 1000);
    // Its own toast still up stays where it is, with its 5 s from now, never one toast sliding over its twin.
    setToast({ ...next, id: toast?.id ?? next.id });
  }, [toast, waiting]); // eslint-disable-line react-hooks/exhaustive-deps

  // The screen went with a question open: nothing stays held with nobody asking.
  useEffect(() => () => void giveBackHeld(sessionId), [sessionId]);
  return { offered, offerAgain };
}
