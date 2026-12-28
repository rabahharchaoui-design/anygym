// The answers to "Keep the set you deleted?" (FinishSheets.tsx UndoStuckSheet), shared by Finish and by
// Discard on Today's resume card: which deleted sets to ask about, bring them back, or keep them deleted.
import type { WorkoutSet } from '../../db/types';
import { discardWorkout } from '../../hooks/discardWorkout';
import type { DeleteUndo } from '../../lib/deleteUndo';
import { plural } from '../../lib/words';
import { deletesFor, letGoDeletes, ownedDeletes, recoverSession, recoveryReady, undoEnded } from './sessionRecovery';

export { deletesFor };
export const TOO_LATE = 'Too late to undo';
export const NOT_BACK = 'Could not bring that set back. Try again.';
/** `n` of the `asked` sets are not kept deleted; the others are. */
export const notKept = (n: number, asked: number) => `Could not keep ${asked === 1 ? 'that set' : plural(n, 'set', 'sets')} deleted`;

/**
 * Before an empty workout is discarded: the deleted sets the user must be asked about (left by an earlier
 * app run, or an Undo that failed). None: a set deleted in this app run and still in its Undo window is
 * over (`over`), as when Finish ends the workout: Discard takes its stored delete, and its Undo puts it back.
 */
export async function deletedToAsk(sessionId: string): Promise<{ ask: string[]; over: ReadonlyMap<string, string> }> {
  await recoverSession(sessionId);
  await recoveryReady(sessionId);
  const deletes = deletesFor(sessionId);
  // An Undo tapped just now lands first: then its set is back, and keeps the workout.
  await deletes.settle();
  return { ask: deletes.unresolved(), over: new Map(ownedDeletes(sessionId)) };
}

/** Discard with those deletes (`over`): its Undo brings them back too, and the question is asked then. */
export async function discardOver(sessionId: string, over: ReadonlyMap<string, string>): ReturnType<typeof discardWorkout> {
  const d = await discardWorkout(sessionId, { over });
  if (d) letGoDeletes(sessionId);
  return d;
}

/** Bring it back. 'late': another open copy of the app settled it meanwhile (issue #4), never a silent loss. */
export async function bringBackDeleted(deletes: DeleteUndo<WorkoutSet>, ids: readonly string[], onBack?: (id: string) => void): Promise<'back' | 'late' | 'failed'> {
  const back = await Promise.all(
    ids.map((id) =>
      deletes.undo(id).then(
        async (item) => {
          if (item) onBack?.(id);
          return !item && (await undoEnded(id).catch(() => false)) ? 'late' : 'back';
        },
        () => 'failed' as const,
      ),
    ),
  );
  return back.includes('failed') ? 'failed' : back.includes('late') ? 'late' : 'back';
}

/**
 * Keep it deleted: how many are NOT kept deleted. 0 once every cancellation is stored, else Finish would put
 * those sets back (PLAN 1.7i). One brought back in another open copy of the app meanwhile counts: that set stays.
 */
export async function keepAllDeleted(deletes: DeleteUndo<WorkoutSet>, ids: readonly string[]): Promise<number> {
  return (await Promise.all(ids.map((id) => deletes.cancel(id).then(() => 0, () => 1)))).reduce<number>((a, b) => a + b, 0);
}
