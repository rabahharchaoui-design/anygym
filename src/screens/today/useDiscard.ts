// Discard on Today's resume card (PLAN 3.5g), with Undo (SPEC 13.1). PLAN SV3: refused with plain
// words while a set of the workout is still saving or did not save; Undo says it worked only once the
// workout and its drafts are stored, and a failed Undo says so and offers Try again.
// PLAN M19a: the workout's own "Discard workout?" uses the same Discard and the same Undo toast.
// A deleted set left by an earlier app run is asked about first ("Keep the set you deleted?"), as on Finish.
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { discardRefusal, discardWorkout, type DiscardDeps } from '../../hooks/discardWorkout';
import { useOpenGuard, useTapGuard } from '../../hooks/useTapGuard';
import { STILL_SAVING } from '../../lib/logQueue';
import type { CloseBy } from '../../ui/closeSheet';
import { undoToast, type ToastMessage } from '../../ui/Toast';

export const NOT_SAVED_YET = 'A set did not save. Open the workout to try again.';
const HAS_SETS = 'Could not discard it. It has sets now.';
export const NOT_DISCARDED = 'Could not discard it. Try again.';
const OVER = 'That workout is already finished';
export const DISCARDED = 'Empty workout discarded';

/** Why a Discard was refused, in words. `notSaved`: where the lifter can try that set again from here. */
export function refusedWords(why: Awaited<ReturnType<typeof discardRefusal>>, notSaved: string): string {
  return { over: OVER, saving: STILL_SAVING, failed: notSaved, deleted: NOT_DISCARDED, sets: HAS_SETS, again: NOT_DISCARDED }[why];
}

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

/** The question before the workout goes: about these deleted sets, of this workout and no other. */
type Asked = { sessionId: string; ids: string[] };

/** The question is over: sets it held (deleted a moment ago, not asked about) have their Undo window again. */
const giveBack = async (sessionId: string) => void (await (await answers()).giveBackHeld(sessionId));

/** `activeId`: the workout on the card now. Everything after a tap is about the workout tapped (or asked about), never this one read again. */
export function useDiscard(activeId: string | undefined, setToast: SetToast) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const guard = useOpenGuard();
  const say = (text: string) => setToast({ id: Date.now(), text });

  // That workout is gone or another one is in its place (another open copy of the app): so is the question.
  const current = asked !== null && asked.sessionId === activeId ? asked : null;
  useEffect(() => {
    if (asked && !current) setAsked(null);
  }, [asked, current]);
  // However the question goes (closed, that workout gone, Today left), nothing stays held behind it.
  useEffect(() => (asked ? () => void giveBack(asked.sessionId).catch(() => undefined) : undefined), [asked]);

  const run = async (sessionId: string, over?: DiscardDeps['over']): Promise<void> => {
    const d = over ? await (await answers()).discardOver(sessionId, over) : await discardWorkout(sessionId);
    if (d) return setToast(discardedToast(d, setToast));
    const why = await discardRefusal(sessionId, { over });
    if (why !== 'deleted' || over) return say(refusedWords(why, NOT_SAVED_YET));
    const found = await (await answers()).deletedToAsk(sessionId);
    if (!found.ask.length) return run(sessionId, found.over);
    // Other sets, deleted a moment ago, never run out behind the question: the discard takes them too.
    await (await answers()).holdJustDeleted(sessionId);
    guard.opened();
    setAsked({ sessionId, ids: found.ask });
  };
  const discard = useTapGuard(() => void (activeId && run(activeId).catch(() => say(NOT_DISCARDED))));

  /** An answer acts once: it takes the question away. */
  const answer = async (keep: boolean) => {
    if (!current) return;
    const { sessionId, ids } = current;
    setAsked(null);
    await giveBack(sessionId).catch(() => undefined);
    try {
      const { bringBackDeleted, keepAllDeleted, deletesFor, NOT_BACK, notKept, TOO_LATE } = await answers();
      const deletes = deletesFor(sessionId);
      if (keep) return (await keepAllDeleted(deletes, ids)) ? await run(sessionId) : say(notKept(deletes, ids));
      const back = await bringBackDeleted(deletes, ids);
      if (back !== 'back') say(back === 'late' ? TOO_LATE : NOT_BACK);
    } catch {
      say(NOT_DISCARDED);
    }
  };
  return {
    discard,
    deletedAsk: {
      open: current !== null,
      sessionId: current?.sessionId ?? '',
      undoStuck: current?.ids ?? null,
      /** Not the second tap of the double tap on Discard that opened it. Back always closes it. */
      onClose: (by?: CloseBy) => void ((!by && guard.early()) || setAsked(null)),
      onRetry: () => void answer(false),
      onKeep: () => void answer(true),
    },
  };
}
