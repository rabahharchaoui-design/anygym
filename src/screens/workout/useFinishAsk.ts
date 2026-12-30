// PLAN M19a bug 2: Finish asks first, in front of the existing finish and discard (it changes
// nothing they save). Exercises left: "Finish anyway" runs the same Finish. Nothing logged:
// "Discard" goes through Today's Discard (hooks/discardWorkout.ts) with its refusal while a write is
// unresolved (PLAN SV3), and hands its Undo to Today's toast.
import { useRef, useState, type MutableRefObject } from 'react';
import { discardBlocker, discardRefusal, discardWorkout } from '../../hooks/discardWorkout';
import { useOpenGuard, useTapGuard } from '../../hooks/useTapGuard';
import { finishAsk, type FinishAsk } from '../../lib/finishAsk';
import { logQueue } from '../../lib/logQueue';
import type { CloseBy } from '../../ui/closeSheet';
import type { useNav } from '../../ui/nav';
import { handDiscard } from '../today/discardHandover';
import { DISCARDED, NOT_DISCARDED, refusedWords } from '../today/useDiscard';
import { deletedToAsk, discardOver } from './deletedAnswers';
import { returnedExercises } from './rowConflicts';
import { giveBackHeld, holdJustDeleted } from './sessionRecovery';
import type { Workout } from './useWorkout';

/** On the workout itself: a Log that did not save is on its row (Try again there). */
export const NOT_SAVED_HERE = 'A set did not save. Try it again first.';

type Deps = {
  w: Workout;
  sessionId: string;
  go: ReturnType<typeof useNav>;
  finishing: MutableRefObject<boolean>;
  /** The existing Finish (useFinish), unchanged. */
  finishNow: () => Promise<void>;
  /** Sets deleted and waiting for their Undo (hidden): Finish resolves them, as before. */
  deleting: number;
  notice: (text: string) => void;
  /** Not finishing after all: sets deleted a moment ago get their Undo offered again (useOfferAgain). */
  offerAgain: (given?: readonly string[]) => void;
};

export function useFinishAsk({ w, sessionId, go, finishing, finishNow, deleting, notice, offerAgain }: Deps) {
  const [ask, setAsk] = useState<FinishAsk | null>(null);
  /** An answer acts once: the second tap of a double tap finds it taken. */
  const answered = useRef(false);

  /** When the question opened: the second tap of a double tap on Finish never closes it (on the scrim). */
  const guard = useOpenGuard();

  /** Nothing keeps the workout but sets deleted in this app run, with nothing to ask about them. */
  const onlyJustDeleted = async () => {
    const { ask: toAsk, over } = await deletedToAsk(sessionId);
    return !toAsk.length && (await discardRefusal(sessionId, { over })) === 'again';
  };

  const askOrFinish = async () => {
    if (finishing.current || w.sessionMissing) return; // over already (useEndedWorkout): this screen is leaving
    // Not loaded yet, or a set still saving: Finish as before (it says so and waits, PLAN SV1).
    if (!w.ready || logQueue.busy(sessionId)) return void finishNow();
    const q = finishAsk(w.entries, w.done, w.sets.length, returnedExercises(sessionId));
    if (!q) return void finishNow();
    // A Log that did not save (or is saving), or a deleted set waiting for its Undo (also one deleted
    // before a restart: the blocker reads the stored delete), is something logged: Finish as before
    // offers Try again, or Bring it back / Keep it deleted. A set deleted a moment ago is only waiting out
    // its window: "Discard workout?" as with nothing logged, never thrown away with no Undo.
    if (q.kind === 'empty' && (deleting > 0 || (await discardBlocker(sessionId).catch(() => 'failed' as const))) && !(await onlyJustDeleted().catch(() => false))) return void finishNow();
    // A set still in its window never runs out behind this question: the discard then takes it, and its Undo brings it
    // back. With sets left to do, it waits for Finish's own question about it.
    await holdJustDeleted(sessionId);
    answered.current = false;
    guard.opened();
    setAsk(q);
  };
  const tap = useTapGuard(() => void askOrFinish());

  const answer = (fn: () => void) => () => {
    if (answered.current) return;
    answered.current = true;
    setAsk(null);
    fn();
  };

  const discard = async () => {
    if (finishing.current || w.sessionMissing) return;
    finishing.current = true;
    let given: readonly string[] = [];
    try {
      given = await giveBackHeld(sessionId); // answered: ordinary deletes again, which discardOver takes
      let d = await discardWorkout(sessionId);
      let over: ReadonlyMap<string, string> | undefined;
      if (!d && (await discardBlocker(sessionId)) === 'deleted') {
        const found = await deletedToAsk(sessionId);
        if (!found.ask.length) d = await discardOver(sessionId, (over = found.over));
      }
      if (!d) {
        finishing.current = false;
        const why = await discardRefusal(sessionId, { over });
        // Deleted meanwhile in another open copy of the app: its question comes first, as on Finish.
        if (why === 'deleted') return void finishNow();
        notice(refusedWords(why, NOT_SAVED_HERE));
        offerAgain(given); // after those words
        return;
      }
      // Exactly Today's Discard: nothing else is cleared, so its Undo brings the workout back as it was.
      handDiscard(sessionId, d);
      go('/', { kind: 'pop', replace: true, state: { toast: DISCARDED, discarded: sessionId } });
    } catch {
      finishing.current = false;
      notice(NOT_DISCARDED);
      offerAgain(given);
    }
  };

  return {
    ask,
    finish: tap,
    /** After "Keep it deleted": nothing left in the workout asks "Discard workout?"; with sets, Finish goes on as before. */
    afterKeep: () => (w.sets.length > 0 ? finishNow() : askOrFinish()),
    /** The scrim, the grabber or Escape: not the second tap of the double tap that opened it. Back always closes it. */
    close: (by?: CloseBy) => {
      if (!by && guard.early()) return;
      setAsk(null);
      offerAgain();
    },
    keepGoing: answer(() => offerAgain()),
    finishAnyway: answer(() => void finishNow()),
    discard: answer(() => void discard()),
  };
}
