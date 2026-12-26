// Drafts stored before 1.7h, moved to their row's slot (split from rowLog.ts, without behavior change).
import { sessionDrafts, writeDrafts, type Draft } from '../../lib/drafts';
import { legacyRowKey, rowKey, slotsOf } from '../../lib/setTable';
import { storageArg, type Deps } from '../../hooks/rowDeps';

/**
 * Drafts from before 1.7h move to their slot: a draft under the exercise id (before 1.7c) goes
 * to the first row still to do; one keyed by set number (`#i`) goes to slot i - logged. A draft of
 * a row that is logged already is dropped. Runs once per exercise view.
 */
export function migrateLegacyRows(sessionId: string, exerciseId: string, logged: ReadonlyArray<{ id: string }>, deps: Deps = {}): void {
  const all = sessionDrafts(sessionId, ...storageArg(deps));
  const slots = slotsOf(all, exerciseId);
  const changes = new Map<string, Draft | null>();
  const take = (slot: number, d: Draft) => {
    if (slot >= 0 && !slots[slot] && !logged.some((s) => s.id === d.id)) {
      while (slots.length <= slot) slots.push(null);
      slots[slot] = d;
      changes.set(rowKey(exerciseId, slot), d);
    }
  };
  for (const [k, d] of all) {
    if (k === exerciseId) {
      take(0, d);
      changes.set(k, null);
    } else if (k.startsWith(`${exerciseId}#`)) {
      const i = Number(k.slice(exerciseId.length + 1));
      if (Number.isInteger(i) && k === legacyRowKey(exerciseId, i)) take(i - logged.length, d);
      changes.set(k, null);
    }
  }
  if (changes.size) writeDrafts(sessionId, changes, ...storageArg(deps));
}
