import { useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { WorkoutSet } from '../../db/types';
import { UnresolvedDeletesError, UnsavedWritesError, finishWorkout } from '../../db/workouts';
import { setsBack } from '../../db/tombstones';
import { changeCount, dropMutations, pendingMutations, retryMutations } from '../../db/mutations';
import { discardBlocker } from '../../hooks/discardWorkout';
import { usePending } from '../../hooks/usePending';
import { useOpenGuard, useTapGuard } from '../../hooks/useTapGuard';
import { UndoUnresolvedError, type DeleteUndo } from '../../lib/deleteUndo';
import { clearSessionDrafts } from '../../lib/drafts';
import { clearExtraSets } from '../../lib/extraSets';
import { snapshotPending } from '../../lib/finishPending';
import { logQueue } from '../../lib/logQueue';
import type { Rest } from '../../lib/rest';
import type { ToastMessage } from '../../ui/Toast';
import type { CloseBy } from '../../ui/closeSheet';
import type { useNav } from '../../ui/nav';
import { bringBackDeleted, keepAllDeleted, NOT_BACK, notKept, TOO_LATE } from './deletedAnswers';
import { disposeDeletes, giveBackHeld, holdJustDeleted, ownedDeletes, recoverSession, recoveryReady } from './sessionRecovery';
import { discardFailed, failedRows, prepareFinish, retryFailed, shownRows, type ShownRow } from './rowLog';
import type { Workout } from './useWorkout';
import { toastOf } from './workoutToast';

export type Unsaved = { rows: number; edits: number; editIds: string[]; rowIds: ShownRow[] };

type Deps = {
  w: Workout;
  sessionId: string;
  /** The exercise on screen (null: the day list): leaving it cancels a Finish still waiting (PLAN SV1). */
  exerciseId: string | null;
  go: ReturnType<typeof useNav>;
  finishing: MutableRefObject<boolean>;
  deletes: DeleteUndo<WorkoutSet>;
  setRest: (r: Rest | null) => void;
  setToast: Dispatch<SetStateAction<ToastMessage | null>>;
  notice: (text: string, retry?: () => void) => void;
  unhide: (id: string) => void;
  /** Not finishing after all: sets deleted a moment ago get their Undo offered again (useOfferAgain). */
  offerAgain: (given?: readonly string[]) => void;
};

/** Finish: the counts and checks, and the two sheets that stop it (sets that did not save, an Undo that did not finish). */
export function useFinish({ w, sessionId, exerciseId, go, finishing, deletes, setRest, setToast, notice, unhide, offerAgain }: Deps) {
  /**
   * Sets whose Log set write failed (PLAN 1.7h) and edits or set type changes whose write failed
   * (PLAN 2.0c), when Finish was refused because of them.
   */
  const [unsaved, setUnsaved] = useState<Unsaved | null>(null);
  /** Deleted sets whose Undo failed or that wait for an answer, when Finish was refused because of them (PLAN 1.7i). */
  const [undoStuck, setUndoStuck] = useState<string[] | null>(null);
  const stuckGuard = useOpenGuard();
  const askStuck = async (ids: string[]) => {
    // Other sets, deleted a moment ago, never run out behind the question.
    await holdJustDeleted(sessionId);
    stuckGuard.opened();
    setUndoStuck(ids);
  };
  /** The scrim, the grabber or Escape: not the second tap of the double tap on Finish that opened it. Back always closes it. */
  const closeUndoStuck = (by?: CloseBy) => {
    if (!by && stuckGuard.early()) return;
    setUndoStuck(null);
    offerAgain();
  };

  /**
   * A Finish waiting for a set still saving (PLAN SV1): `left` once the lifter leaves the screen it
   * was tapped on (Back, another exercise, the app's screen closing). It then never finishes on its
   * own: the queue reopens (the write still lands and saves its set) and checks work again. Once the
   * workout is being finished (finishWorkout called) it can no longer be left.
   */
  const waiting = useRef<{ left: boolean } | null>(null);
  // PLAN POL2: Finish's button shows its bar while this runs (read only: it watches the same promise).
  const pending = usePending();
  const leaveWaiting = () => {
    const wait = waiting.current;
    if (!wait) return;
    wait.left = true;
    waiting.current = null;
    pending.forget();
    finishing.current = false;
    logQueue.reopen(sessionId);
    deletes.reopen();
  };
  useEffect(() => leaveWaiting, [exerciseId]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishNow = () => pending.track(runFinish());
  const runFinish = async () => {
    // Over already (finished in another tab): this screen waits for its last Log and leaves (useEndedWorkout).
    if (finishing.current || w.sessionMissing) return;
    // Nothing is counted while a required read failed or is still loading (PLAN 1.7h).
    if (!w.ready) {
      notice(w.error ? 'Could not load this workout. Try again.' : 'Still loading. Try again in a moment.');
      return;
    }
    finishing.current = true;
    const wait = (waiting.current = { left: false });
    // From this moment no new Log set starts (synchronous), so nothing lands after the count.
    logQueue.close(sessionId);
    // A set checked a moment ago is still saving (PLAN SV1): Finish waits for it, and says so.
    if (logQueue.busy(sessionId)) notice('Still saving a set. Finishing once it is saved.');
    const reopen = () => {
      if (waiting.current === wait) waiting.current = null;
      if (wait.left) return; // already reopened when the lifter left
      finishing.current = false;
      logQueue.reopen(sessionId);
      deletes.reopen();
    };
    let older: string[] = [];
    try {
      // The workout's recovery has run (PLAN 1.7k): an Undo asked for before a restart is back in
      // the manager as unresolved, so close() below sees it. A recovery that fails refuses Finish.
      await recoveryReady(sessionId);
      // No new delete or Undo from here; every write still running lands before the sets are counted.
      // A set deleted a moment ago, its Undo still offered: asked about, never dropped with its toast. Held
      // before close() refuses, so the question names every set that waits, and none runs out behind it.
      older = deletes.unresolved();
      await holdJustDeleted(sessionId);
      if (wait.left) return offerAgain();
      await deletes.close();
      // A set whose write failed is never dropped: Finish stops and asks (the drafts and the workout stay).
      const failed = await prepareFinish(sessionId);
      // An edit or set type change that failed is never dropped silently either (PLAN 2.0c), also
      // one whose journal write failed (held in memory, PLAN 2.0e).
      const changes = await pendingMutations(sessionId);
      if (wait.left) return; // the lifter left while it waited: nothing finishes on its own
      if (failed.length || changes.length) {
        reopen();
        setUnsaved({ rows: failed.length, edits: changeCount(changes), editIds: changes.map((c) => c.id), rowIds: shownRows(failed) });
        return;
      }
      // Finish keeps the plan pointer as it was, inside its own transaction, for Undo on Today.
      // The pending and added rows are kept with it for Undo on Today (PLAN 2.0c).
      waiting.current = null; // from here the workout is being finished, and leaving no longer cancels it
      const result = await finishWorkout(sessionId, undefined, undefined, snapshotPending(sessionId), ownedDeletes(sessionId));
      disposeDeletes(sessionId);
      setRest(null);
      clearSessionDrafts(sessionId);
      clearExtraSets();
      // PLAN M18a: the badges this workout earned are stored now (once ever, dated with the save);
      // never awaited, never blocking the finish screen, and a failure is picked up by the next read.
      // PLAN 5.3: through the finish screen's own file (fetched while the workout was open), so the
      // gym badge rules are not in the first download; the finish screen's read awards them too.
      if (result.saved) void import('./finish/FinishScreen').then((m) => m.awardSaved(sessionId)).catch(() => undefined);
      if (result.saved) go(`/workout/${sessionId}/done`, { kind: 'push', replace: true, flat: true });
      else
        go('/', {
          kind: 'pop',
          replace: true,
          state: { toast: 'Nothing logged · Workout discarded' },
        });
    } catch (err) {
      reopen();
      // An Undo the user asked for never landed: Finish waits until it does or they cancel it.
      // Nothing else in the workout: only the older ones, the newer wait behind it ("Discard workout?" takes those).
      if (err instanceof UndoUnresolvedError) await askStuck(!w.sets.length && older.length ? older : err.ids);
      else if (err instanceof UnresolvedDeletesError) {
        // A deletion this app run does not know (another tab's): brought in as unresolved, so the
        // same Restore or Keep deleted choice applies and Finish never discards it (PLAN 2.0f).
        await recoverSession(sessionId).catch(() => undefined);
        await askStuck(err.ids);
      } else if (err instanceof UnsavedWritesError) {
        // Journaled after the checks above (another tab, PLAN 2.0e): Finish refused in its own
        // transaction, nothing changed. The same choice as above.
        const rows = await failedRows(sessionId).catch(() => []);
        const changes = await pendingMutations(sessionId).catch(() => []);
        // Settled meanwhile (the other tab's write ended): nothing to choose, so no sheet. Anything still
        // unresolved, also what cannot be listed, keeps the sheet.
        const why = await discardBlocker(sessionId).catch(() => 'failed' as const);
        const settled = !rows.length && !changes.length && why !== 'saving' && why !== 'failed';
        if (settled) notice('Could not finish. Try again.');
        else setUnsaved({ rows: rows.length, edits: changeCount(changes), editIds: changes.map((c) => c.id), rowIds: shownRows(rows) });
      } else {
        notice('Could not finish. Try again.');
        offerAgain(); // after those words: nothing stays held with nobody asking
      }
    }
  };
  const finish = useTapGuard(() => void finishNow());

  /** The Undo sheet: Try again puts the sets back (then finishes), or keep them deleted. */
  const retryUndos = async () => {
    const ids = undoStuck ?? [];
    setUndoStuck(null);
    const given = await giveBackHeld(sessionId);
    const back = await bringBackDeleted(deletes, ids, unhide);
    if (back === 'back') await finishNow();
    else {
      notice(back === 'late' ? TOO_LATE : NOT_BACK);
      offerAgain(given);
    }
  };
  /** `next`: Finish goes on, or asks "Discard workout?" when nothing is left in it (useFinishAsk's afterKeep). */
  const keepDeleted = async (next: () => Promise<void>) => {
    const ids = undoStuck ?? [];
    setUndoStuck(null);
    // Before any is given back: one brought back in another open copy of the app stays (isLeftOver), never deleted again.
    const kept = await keepAllDeleted(deletes, ids);
    const given = await giveBackHeld(sessionId);
    if (kept) return next();
    // Brought back in another open copy of the app meanwhile: Try again would finish with it, not keep it deleted.
    if (await setsBack(ids).catch(() => 0)) notice(notKept(deletes, ids));
    else setToast(toastOf(notKept(deletes, ids), { label: 'Try again', onPress: () => void finishNow() }));
    offerAgain(given);
  };

  /** The unsaved sets sheet: Try again writes them (then finishes), or finish without them. */
  const unsavedBusy = useRef(false);
  const retryUnsaved = async () => {
    if (unsavedBusy.current) return;
    unsavedBusy.current = true;
    setUnsaved(null);
    try {
      const rows = await retryFailed(sessionId);
      const edits = await retryMutations(sessionId);
      if (rows && edits) await finishNow();
      else notice(rows ? 'Could not save that change. Try again.' : 'Could not save that set. Try again.');
    } finally {
      unsavedBusy.current = false;
    }
  };
  const finishWithout = async () => {
    if (unsavedBusy.current) return;
    unsavedBusy.current = true;
    // Only the changes the sheet told about (PLAN 2.0e): one made after that still asks.
    // And only the failed Logs it listed, at the revision listed (PLAN 2.0k): a later one still asks.
    const shown = unsaved?.editIds ?? [];
    const rowsShown = unsaved?.rowIds ?? [];
    setUnsaved(null);
    try {
      await discardFailed(sessionId, undefined, rowsShown);
      await dropMutations(sessionId, undefined, shown);
      await finishNow();
    } catch {
      notice('Could not finish. Try again.');
    } finally {
      unsavedBusy.current = false;
    }
  };
  return { finish, finishNow, finishBusy: pending.busy, unsaved, setUnsaved, undoStuck, closeUndoStuck, retryUndos, keepDeleted, retryUnsaved, finishWithout };
}
