import { useEffect } from 'react';
import { useSetBack } from '../../hooks/useSetBack';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import type { CloseBy } from '../../ui/closeSheet';
import { leftTitle, type FinishAsk } from '../../lib/finishAsk';
import { isLeftOver, maybeClosedSince } from './sessionRecovery';
import type { Unsaved } from './useFinish';
import styles from './Sheets.module.css';

type UnsavedProps = { unsaved: Unsaved | null; onClose: () => void; onRetry: () => void; onFinishWithout: () => void };

/** Finish was refused: some sets or edits did not save. Try again, or finish without them. */
export function UnsavedSheet({ unsaved, onClose, onRetry, onFinishWithout }: UnsavedProps) {
  return (
    <Sheet open={unsaved !== null} onClose={onClose} label={unsaved && unsaved.rows === 0 ? 'Change not saved' : 'Set not saved'}>
      <div className={styles.sheetBody} data-testid="unsaved-sheet">
        <h2 className={styles.sheetTitle}>{unsavedTitle(unsaved)}</h2>
        <p className={styles.sheetSub}>{unsavedSub(unsaved)}</p>
        <Button onClick={onRetry}>
          Try again
        </Button>
        <Button variant="secondary" onClick={onFinishWithout} data-commit>
          {(unsaved?.rows ?? 1) + (unsaved?.edits ?? 0) === 1 ? 'Finish without it' : 'Finish without them'}
        </Button>
      </div>
    </Sheet>
  );
}

type AskProps = { ask: FinishAsk | null; onClose: (by?: CloseBy) => void; onKeepGoing: () => void; onFinish: () => void; onDiscard: () => void };

/**
 * PLAN M19a: Finish asks first. Exercises left: "Finish anyway" or "Keep going". Nothing logged:
 * "Discard workout?" (Today's Discard, with its Undo) or "Keep going". Keep going closes the sheet.
 */
export function FinishAskSheet({ ask, onClose, onKeepGoing, onFinish, onDiscard }: AskProps) {
  const empty = ask?.kind === 'empty';
  return (
    <Sheet open={ask !== null} onClose={onClose} label={empty ? 'Discard workout?' : 'Finish anyway?'}>
      <div className={styles.sheetBody} data-testid="finish-ask" data-ask={ask?.kind}>
        <h2 className={styles.sheetTitle}>{ask?.kind === 'left' ? leftTitle(ask.exercises) : 'Discard workout?'}</h2>
        <p className={styles.sheetSub}>{empty ? 'Nothing is logged yet. Undo brings it back.' : 'Save what you did now, or keep going.'}</p>
        <Button onClick={empty ? onDiscard : onFinish} data-commit>
          {empty ? 'Discard' : 'Finish anyway'}
        </Button>
        <Button variant="secondary" onClick={onKeepGoing}>
          Keep going
        </Button>
      </div>
    </Sheet>
  );
}

export type StuckProps = { sessionId: string; undoStuck: string[] | null; onClose: (by?: CloseBy) => void; onRetry: () => void; onKeep: () => void };

/** Finish was refused: an Undo did not land. Bring the sets back, or keep them deleted. */
export function UndoStuckSheet({ sessionId, undoStuck, onClose, onRetry, onKeep }: StuckProps) {
  // Deleted sets an earlier app run left without an Undo asked for (PLAN 2.0e): asked plainly. The app
  // cannot know whether it was closed, frozen or is open in another copy, so it says "may" (issue #4).
  // Deleted in this app run (Finish inside the window, or a discard that was undone): it was not closed, so nothing is said.
  // Sets that wait for different reasons share the plain question: a sentence is said only when it is true of every one.
  const leftOver = !!undoStuck?.length && undoStuck.every((id) => isLeftOver(sessionId, id));
  // One of them was brought back in another open copy of the app: this question is answered. (An Undo tapped
  // here that a recovery finished keeps its sheet: there "Keep it deleted" is the later word, PLAN 1.7i.)
  const answered = useSetBack(undoStuck) && leftOver;
  useEffect(() => {
    if (answered) onClose('settled');
  }, [answered]); // eslint-disable-line react-hooks/exhaustive-deps
  const plain = !!undoStuck?.some((id) => isLeftOver(sessionId, id));
  const mayHaveClosed = leftOver && undoStuck.every((id) => maybeClosedSince(sessionId, id));
  const why = !plain ? 'You tapped Undo, but it did not save.' : mayHaveClosed ? 'The app may have closed before you could tap Undo.' : '';
  return (
    <Sheet open={undoStuck !== null} onClose={onClose} label={plain ? 'Keep it deleted?' : 'Undo did not finish'}>
      <div className={styles.sheetBody} data-testid="undo-stuck-sheet">
        <h2 className={styles.sheetTitle}>{undoStuckTitle(undoStuck, plain)}</h2>
        {why && <p className={styles.sheetSub}>{why}</p>}
        <Button onClick={onRetry}>
          {plain ? ((undoStuck?.length ?? 1) === 1 ? 'Bring it back' : 'Bring them back') : 'Try again'}
        </Button>
        <Button variant="secondary" onClick={onKeep} data-commit>
          {(undoStuck?.length ?? 1) === 1 ? 'Keep it deleted' : 'Keep them deleted'}
        </Button>
      </div>
    </Sheet>
  );
}

function undoStuckTitle(ids: string[] | null, plain: boolean): string {
  const n = ids?.length ?? 1;
  if (plain) return n === 1 ? 'Keep the set you deleted?' : `Keep the ${n} sets you deleted?`;
  return n === 1 ? 'A deleted set did not come back' : `${n} deleted sets did not come back`;
}

/** "1 set did not save", "2 changes did not save", "1 set and 1 change did not save" (PLAN 2.0c). */
function unsavedTitle(u: { rows: number; edits: number } | null): string {
  const rows = u?.rows ?? 1;
  const edits = u?.edits ?? 0;
  const part = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (edits === 0) return `${part(rows, 'set', 'sets')} did not save`;
  if (rows === 0) return `${part(edits, 'change', 'changes')} did not save`;
  return `${part(rows, 'set', 'sets')} and ${part(edits, 'change', 'changes')} did not save`;
}

function unsavedSub(u: { rows: number; edits: number } | null): string {
  const rows = u?.rows ?? 1;
  const edits = u?.edits ?? 0;
  if (edits === 0) return rows === 1 ? 'It is still on its row.' : 'They are still on their rows.';
  if (rows === 0) return edits === 1 ? 'Your edit is not saved yet.' : 'Your edits are not saved yet.';
  return 'Nothing is lost yet.';
}
