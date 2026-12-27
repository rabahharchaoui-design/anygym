import type { WorkoutSet } from '../../db/types';
import { typeOfSet, type PendingRow, type SetType } from '../../lib/setTable';

/** What the "Set type" sheet was opened on, by identity: a logged set, or a row still to do (its draft id). */
export type TypingTarget = { setId: string } | { rowId: string };
/** That set as it is now. */
export type TypingSet = { n: number; type: SetType } & ({ set: WorkoutSet } | { row: PendingRow; rowId: string });

/**
 * The set the sheet is open on as it is now, or null when it is gone: the sheet then closes. Its number is
 * only ever read from the rows shown now, so the sheet can never name a set that is not there.
 */
export function typingSet(target: TypingTarget | null, logged: readonly WorkoutSet[], rowById: (id: string) => PendingRow | undefined): TypingSet | null {
  if (!target) return null;
  if ('setId' in target) {
    const at = logged.findIndex((s) => s.id === target.setId);
    return at < 0 ? null : { n: at + 1, type: typeOfSet(logged[at]!), set: logged[at]! };
  }
  const row = rowById(target.rowId);
  return row ? { n: row.index + 1, type: row.type, row, rowId: target.rowId } : null;
}
