import { useEffect, useLayoutEffect } from 'react';
import type { SetKind } from '../../db/types';
import { newId } from '../../db/ids';
import { idleAfterPaint } from '../../ui/afterPaint';
import { saveDraft, writeDrafts, type Draft } from '../../lib/drafts';
import { retrySubmission } from '../../lib/sent';
import { logQueue } from '../../lib/logQueue';
import { markSubmitted, rowKey, slotChanges, storedType, type PendingRow } from '../../lib/setTable';
import { captureHold, elapsedMs, startWatch, stopWatch } from '../../lib/timer';
import { unlockAudio } from '../../lib/tone';
import { useTapGuard } from '../../hooks/useTapGuard';
import { tick } from '../../ui/haptics';
import { rowsOf, submitRow } from './rowLog';
import { NOT_SAVED_SET } from './useUnsavedOnReturn';
import type { ExerciseRows } from './useExerciseRows';

/** The same row was checked in two tabs and the other one was saved first. */
const OTHER_TAB_FIRST = 'This set was logged in another tab. Your numbers are the next row.';

type Deps = {
  rx: ExerciseRows;
  onLogged: (exerciseId: string, kind: SetKind, tappedAt?: number) => void;
  onNotice: (text: string, retry?: () => void) => void;
  /** Only a picture of the exercise: the hold timer never logs by itself. */
  still?: boolean;
};

/** Logging a row (one tap on its ✓), retrying a failed one, and the hold timer that checks itself at its target. */
export function useLogRow({ rx, onLogged, onNotice, still = false }: Deps) {
  const { w, sessionId, exerciseId, gym, kind, timed, key, setFresh, draftAt, slotOf, rows, current, watch, running, liveSeconds, writeRow, refresh } = rx;

  // A double tap on one ✓ logs one set; checking the next row right after is fine (SPEC 13.3).
  // Race proof, never time based (PLAN 1.12): the row is claimed synchronously with its one
  // submission (logQueue.claim), so a second tap in the same task, during the write, or on a stale
  // render after the write landed resolves to that same submission.
  // Claims are released by the identity the view shows as committed, never by row position (1.7j).
  useLayoutEffect(() => logQueue.release(key, (id) => w.committed.has(id)), [key, w.committed]);
  const log = (row: PendingRow, cap?: number): Promise<boolean> | undefined => {
    // Finish started (synchronous), or a write landed that this render does not show yet (a stale
    // row could be the one just logged). Another row's write still running is fine (PLAN SV1): this
    // check queues behind it with its own write, and is acknowledged only when that one commits.
    if (!kind || logQueue.stale(key) || logQueue.closed(sessionId)) return;
    const heldId = draftAt(slotOf(row))?.id;
    if (heldId && logQueue.claimed(key, heldId)) return;
    unlockAudio();
    let seconds = row.seconds;
    if (timed && row.index === current?.index && elapsedMs(watch, Date.now()) > 0) {
      // A running hold is stopped and read at this very moment, never a stale value (1.10c).
      const captured = captureHold(watch, Date.now());
      // An automatic check at the target logs the target, never a tick more.
      seconds = cap !== undefined ? Math.min(cap, captured.seconds) : captured.seconds;
      writeRow(row, { watch: captured.watch, seconds });
    }
    if (row.load === null || (timed ? !seconds : !row.reps)) return;
    // Stored before the write (PLAN 1.7h): the row's id, values and version with its submitted
    // mark, and what the rows above show, so a kill at any point loses and duplicates nothing.
    const before = rowsOf(sessionId, exerciseId);
    const marked = markSubmitted(before, rows, slotOf(row), { load: row.load, type: row.type, gymId: gym.id, ...(timed ? { seconds } : { reps: row.reps }) }, newId);
    writeDrafts(sessionId, slotChanges(exerciseId, before, marked.slots));
    const at = performance.now();
    setFresh((f) => new Map(f).set(marked.draft.id, at));
    tick();
    return logQueue.claim(key, marked.draft.id, () => submitAndTell(marked.draft));
  };

  /** Writes a submitted row; it lands even if this view closed meanwhile (rowLog.ts). */
  const submitAndTell = async (draft: Draft, now = false): Promise<boolean> => {
    // The row already shows checked (its submitted draft is stored): the IndexedDB write and the
    // record lookup it triggers start once the check's frame has painted (critic B1, round 3).
    if (!now) await idleAfterPaint();
    const ok = await submitRow(sessionId, exerciseId, draft, { onLanded: () => onLogged(exerciseId, storedType(draft.type ?? 'normal').kind, draft.sent?.at), onConflict: () => onNotice(OTHER_TAB_FIRST) });
    if (!ok && !logQueue.closed(sessionId)) onNotice(NOT_SAVED_SET, () => void retry(draft.id));
    refresh();
    return ok;
  };
  /**
   * Try again on a failed set: the same row (same id) saving exactly what its ✓ submitted, never
   * edits made since (PLAN SV1, lib/sent.ts: they stay as the next row once it lands).
   */
  const retry = async (id: string) => {
    const at = rowsOf(sessionId, exerciseId).findIndex((d) => d?.id === id);
    const now = at >= 0 ? draftAt(at) : null;
    if (!now || now.submitted === undefined || logQueue.claimed(key, id) || logQueue.closed(sessionId)) return;
    const again = retrySubmission(now, newId());
    saveDraft(sessionId, rowKey(exerciseId, at), again.stored);
    await submitAndTell(again.payload, true);
  };

  const toggleWatch = useTapGuard(() => {
    if (!current) return;
    const t = Date.now();
    writeRow(current, {
      watch: running ? stopWatch(watch, t) : startWatch(watch, t),
    });
  });

  // The hold reached its target: it checks itself, logging exactly the target (with the tick).
  const holdTarget = timed ? current?.seconds : undefined;
  useEffect(() => {
    if (still || !timed || !running || !current || !holdTarget || liveSeconds < holdTarget) return;
    void log(current, holdTarget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, timed, running, liveSeconds, holdTarget, current?.index]);

  return { log, toggleWatch };
}
