import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react';
import { plural } from '../../lib/words';
import { isUndoToast, type ToastMessage } from '../../ui/Toast';
import { giveBackHeld, ownedDeletes } from './sessionRecovery';
import { toastOf } from './workoutToast';

type Offer = { ids: readonly string[]; tokens: readonly (string | undefined)[]; toast: ToastMessage };
type Deps = { sessionId: string; restore: (id: string) => void; setToast: Dispatch<SetStateAction<ToastMessage | null>> };

/**
 * Finish holds the sets still in their Undo window and its question hides their toast. When the person does
 * not finish after all, those sets are ordinary deletes again and Undo is offered again for its usual 5 s:
 * an exercise removed with its sets by its own toast (it knows the exercise's place), several by one Undo.
 */
export function useOfferAgain({ sessionId, restore, setToast }: Deps) {
  /** Removed exercises: their toast, and which deletions it undoes. */
  const groups = useRef<Offer[]>([]);
  const tokensNow = useCallback((ids: readonly string[]) => ids.map((id) => ownedDeletes(sessionId).get(id)), [sessionId]);
  const offered = (ids: readonly string[], toast: ToastMessage) => void groups.current.push({ ids, tokens: tokensNow(ids), toast });

  const offerAgain = () => {
    void giveBackHeld(sessionId).then((ids) => {
      if (!ids.length) return;
      const whole = groups.current.filter((g) => g.ids.every((id) => ids.includes(id)) && tokensNow(g.ids).every((t, i) => t === g.tokens[i]));
      const single = ids.filter((id) => !whole.some((g) => g.ids.includes(id)));
      // The same toast as a new message: its 5 s start again.
      if (whole.length === 1 && !single.length) return setToast({ ...whole[0]!.toast });
      const undo = () => {
        setToast(null);
        single.forEach(restore);
        for (const g of whole) g.toast.action?.onPress();
      };
      const next = toastOf(ids.length === 1 ? 'Set deleted' : `${plural(ids.length, 'set', 'sets')} deleted`, { label: 'Undo', onPress: undo });
      // Still up with the same words: it stays where it is, with its 5 s from now, never one toast sliding over its twin.
      setToast((cur) => (cur && isUndoToast(cur) && cur.text === next.text ? { ...next, id: cur.id } : next));
    });
  };
  return { offered, offerAgain };
}
