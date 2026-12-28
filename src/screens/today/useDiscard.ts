// Discard on Today's resume card (PLAN 3.5g), with Undo (SPEC 13.1). PLAN SV3: refused with plain
// words while a set of the workout is still saving or did not save; Undo says it worked only once the
// workout and its drafts are stored, and a failed Undo says so and offers Try again.
// PLAN M19a: the workout's own "Discard workout?" uses the same Discard and the same Undo toast.
// A deleted set left by an earlier app run is asked about first ("Keep the set you deleted?"), as on Finish.
import { useState, type Dispatch, type SetStateAction } from 'react';
import { discardBlocker, discardWorkout } from '../../hooks/discardWorkout';
import { useTapGuard } from '../../hooks/useTapGuard';
import { STILL_SAVING } from '../../lib/logQueue';
import { undoToast, type ToastMessage } from '../../ui/Toast';

export const NOT_SAVED_YET = 'A set did not save. Open the workout to try again.';
export const HAS_SETS = 'Could not discard it. It has sets now.';
export const NOT_DISCARDED = 'Could not discard it. Try again.';
export const DISCARDED = 'Empty workout discarded';

type SetToast = Dispatch<SetStateAction<ToastMessage | null>>;
export type Discard = NonNullable<Awaited<ReturnType<typeof discardWorkout>>>;

/** "Empty workout discarded · Undo": Undo puts the workout back, or says why it could not. */
export function discardedToast(d: Discard, setToast: SetToast): ToastMessage {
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
  return undoToast(Date.now(), DISCARDED, undo);
}

/** The question's logic is the workout's own file: fetched when it is needed, never with Today. */
const answers = () => import('../workout/deletedAnswers');

export function useDiscard(sessionId: string | undefined, setToast: SetToast) {
  /** The deleted sets asked about before the workout goes (null: no question). */
  const [deleted, setDeleted] = useState<string[] | null>(null);
  const say = (text: string) => setToast({ id: Date.now(), text });

  const run = async (id: string, settled = false): Promise<void> => {
    const d = await discardWorkout(id);
    if (d) return setToast(discardedToast(d, setToast));
    const why = await discardBlocker(id);
    if (why !== 'deleted') return say(why === 'saving' ? STILL_SAVING : why === 'failed' ? NOT_SAVED_YET : HAS_SETS);
    if (settled) return say(NOT_DISCARDED);
    const ids = await (await answers()).deletedToAsk(id);
    if (ids.length) return setDeleted(ids);
    return run(id, true);
  };
  const discard = useTapGuard(() => void (sessionId && run(sessionId).catch(() => say(NOT_DISCARDED))));

  /** An answer acts once: it takes the question away. */
  const answer = async (keep: boolean) => {
    const ids = deleted;
    if (!sessionId || !ids) return;
    setDeleted(null);
    try {
      const { bringBackDeleted, keepAllDeleted, deletesFor, NOT_BACK, NOT_KEPT, TOO_LATE } = await answers();
      const deletes = deletesFor(sessionId);
      if (keep) return (await keepAllDeleted(deletes, ids)) ? await run(sessionId) : say(NOT_KEPT);
      const back = await bringBackDeleted(deletes, ids);
      if (back !== 'back') say(back === 'late' ? TOO_LATE : NOT_BACK);
    } catch {
      say(NOT_DISCARDED);
    }
  };
  return { discard, deletedAsk: { open: deleted !== null, undoStuck: deleted, onClose: () => setDeleted(null), onRetry: () => void answer(false), onKeep: () => void answer(true) } };
}
