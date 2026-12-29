import { useRef, type Dispatch, type SetStateAction } from 'react';
import { isUndoToast, type ToastMessage } from '../../ui/Toast';
import { giveBackHeld, ownedDeletes } from './sessionRecovery';
import { toastOf } from './workoutToast';

type Offer = { ids: readonly string[]; tokens: readonly (string | undefined)[]; toast: ToastMessage };
type Deps = { sessionId: string; restore: (id: string) => void; setToast: Dispatch<SetStateAction<ToastMessage | null>> };

/**
 * "Discard workout?" holds the sets still in their Undo window while it is open. When the person keeps going,
 * those sets are ordinary deletes again and the newest one's Undo is offered again for its usual 5 s, as it
 * was before the question: an exercise removed with its sets by its own toast (it knows the exercise's place).
 */
export function useOfferAgain({ sessionId, restore, setToast }: Deps) {
  /** Removed exercises: their toast, and which deletions it undoes. */
  const groups = useRef<Offer[]>([]);
  const tokensNow = (ids: readonly string[]) => ids.map((id) => ownedDeletes(sessionId).get(id));
  const offered = (ids: readonly string[], toast: ToastMessage) => void groups.current.push({ ids, tokens: tokensNow(ids), toast });

  const offerAgain = () => {
    void giveBackHeld(sessionId).then((ids) => {
      const last = ids.at(-1);
      if (last === undefined) return;
      const group = groups.current.find((g) => g.ids.includes(last) && tokensNow(g.ids).every((t, i) => t === g.tokens[i]));
      // The same toast as a new message: its 5 s start again.
      if (group) return setToast({ ...group.toast });
      const next = toastOf('Set deleted', { label: 'Undo', onPress: () => restore(last) });
      // Still up with the same words: it stays where it is, with its 5 s from now, never one toast sliding over its twin.
      setToast((cur) => (cur && isUndoToast(cur) && cur.text === next.text ? { ...next, id: cur.id } : next));
    });
  };
  return { offered, offerAgain };
}
