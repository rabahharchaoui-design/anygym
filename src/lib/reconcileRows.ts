// Pending row drafts against committed Log set writes (split from setTable.ts, PLAN SV2). Pure.
// PLAN SV2 (saving audit items 3 and 5): a draft is used up only by payload evidence: what its id
// committed (the receipt's fingerprint, or what a set saved without a receipt holds), or an earlier
// payload of the very row that was saved (the receipt's lineage, Draft.ancestors) at a revision no
// newer than the saved one. Revisions are tab local, so a revision number alone never consumes a
// draft: other or unknown input is kept as the next row under its successor id, never lost.
import type { Draft } from './draftTypes';
import { storedType } from './setTypes';
import { payloadFp, UNKNOWN_FP } from './submission';

/**
 * Committed Log set writes: set id → the draft version it submitted (undefined: a set with no
 * submission). `fps` (PLAN 2.0l): the fingerprint of what each write saved (UNKNOWN_FP: not
 * knowable); an id without one proves nothing about any draft. `ancestors` (PLAN SV2): the earlier
 * payloads of the row each write saved.
 */
export type Committed = ReadonlyMap<string, number | undefined> & {
  readonly fps?: ReadonlyMap<string, string>;
  readonly ancestors?: ReadonlyMap<string, readonly string[]>;
};

/** The fingerprint of what a draft's Log set write saves (null: it cannot be logged). */
export function draftFp(d: Draft): string | null {
  if (!d.load) return null;
  const timed = d.load.kind === 'timed';
  const count = timed ? d.seconds : d.reps;
  if (!count) return null;
  const t = storedType(d.type ?? 'normal');
  return payloadFp({ ...(timed ? { seconds: count } : { reps: count }), load: d.load, kind: t.kind, failure: t.failure });
}

/**
 * The identity a row edited during its own Log set write continues under (PLAN 1.7j): derived
 * from the submitted id alone (A → A~1 → A~2), so it is durable by construction. A restart that
 * reconciles a stale copy of the original draft lands on exactly the id the newer values were
 * logged with, and finds it committed, instead of minting a fresh id that could log them again.
 */
export function successorOf(id: string): string {
  const m = /^(.*)~(\d+)$/.exec(id);
  return m ? `${m[1]}~${Number(m[2]) + 1}` : `${id}~1`;
}

/** Longest successor chain followed (a guard: real chains are one or two long). */
const MAX_CHAIN = 64;

/** Whether the write committed under `d.id` saved this draft's input or provably superseded it. */
function usedUp(d: Draft, committed: Committed): boolean {
  const saved = committed.fps?.get(d.id);
  if (saved === undefined || saved === UNKNOWN_FP) return false;
  // An edit made after the write was handed its values (a higher revision) is the user's newer input.
  const rev = committed.get(d.id) ?? d.submitted ?? d.rev ?? 0;
  if ((d.rev ?? 0) > rev) return false;
  const mine = draftFp(d);
  return mine !== null && (mine === saved || (committed.ancestors?.get(d.id) ?? []).includes(mine));
}

/**
 * Reconciles pending row drafts with committed writes (PLAN 1.7h, SV2). A draft used up (usedUp)
 * loses its slot and the rows below move up one. Any other draft whose id committed stays where it
 * is under its successor id (successorOf, PLAN 1.7j: it becomes the next set) without its submitted
 * mark or lineage, and the drafts below keep their own slots: nothing is overwritten or dropped. The chain is
 * followed: a successor that committed too is judged the same way, by its own evidence. Returns the
 * new slots, or null when nothing changed. `_newId` is unused (kept for callers).
 */
export function reconcileRows(slots: ReadonlyArray<Draft | null>, committed: Committed, _newId?: () => string): Array<Draft | null> | null {
  const out = [...slots];
  let changed = false;
  for (let j = out.length - 1; j >= 0; j--) {
    let d = out[j] ?? null;
    for (let hops = 0; d && committed.has(d.id) && hops < MAX_CHAIN; hops++) {
      changed = true;
      if (usedUp(d, committed)) d = null;
      else {
        // A new set: its own lineage starts at its successor id (an earlier row's never proves it).
        const { submitted: _done, ancestors: _past, ...kept } = d;
        d = { ...kept, id: successorOf(d.id) };
      }
    }
    if (out[j] && d === null) out.splice(j, 1);
    else out[j] = d;
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return changed ? out : null;
}
