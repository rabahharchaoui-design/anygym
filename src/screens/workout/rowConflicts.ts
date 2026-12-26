// A checked row whose id was saved with other values by another app context (two tabs checked the same
// row). The saved set stays; this input is kept as a row of its own, never lost (the rule of PLAN 2.0l).
// The row can be gone from this tab's drafts by then: the other tab's ✓ replaced it there. So the input
// is put back from the Log itself, or from its journal entry when that Log never came to an end. Its
// journal entry is used up in the transaction that makes the row durable, never before.
import type { AnyGymDB } from '../../db/schema';
import type { JournalEntry } from '../../db/types';
import { draftsDurableMerge, type Draft } from '../../lib/drafts';
import { sentOf } from '../../lib/sent';
import { draftFp, insertSlot, successorOf, type Committed } from '../../lib/setTable';
import { saveFreeingRoom } from '../../lib/storageFull';

/** The fingerprint of what a journaled Log saves (null: a change to a saved set, or nothing to log). */
export const entryFp = (e: JournalEntry): string | null => (e.mutation ? null : draftFp(e.draft as Draft));

/** True when the set saved under this entry's id holds other values than the entry. */
export function conflicts(e: JournalEntry, committed: Committed): boolean {
  const saved = committed.fps?.get(e.id);
  const mine = entryFp(e);
  return saved !== undefined && mine !== null && saved !== mine;
}

/** Longest successor chain followed (a guard: real chains are one or two long). */
const MAX_CHAIN = 64;

/**
 * The exercise's rows with `input` kept under the first free successor of its id, at its own slot
 * (rows from there move down, nothing is overwritten); null when it is kept or saved already: under its
 * id, or under a successor that holds it or was edited from it. `failed`: it comes back as a Log that
 * did not save (Try again), else as an ordinary row still to do.
 */
export function keepInput(slots: ReadonlyArray<Draft | null>, key: string, input: Draft, committed: Committed, failed: boolean): Array<Draft | null> | null {
  const fp = draftFp(input);
  if (fp === null) return null;
  const rowOf = (id: string) => slots.find((d) => d?.id === id);
  const own = rowOf(input.id);
  if (own && draftFp(own) === fp) return null;
  let id = successorOf(input.id);
  for (let n = 0; n < MAX_CHAIN; n++, id = successorOf(id)) {
    const row = rowOf(id);
    if (row && (draftFp(row) === fp || row.ancestors?.includes(fp))) return null;
    if (committed.has(id) && (committed.fps?.get(id) === fp || committed.ancestors?.get(id)?.includes(fp))) return null;
    if (!row && !committed.has(id)) break;
  }
  const { submitted, ancestors: _past, ...values } = input;
  const rev = submitted ?? input.rev ?? 0;
  const kept: Draft = failed ? { ...values, id, submitted: rev, sent: input.sent ?? sentOf(input) } : { ...values, id };
  const slot = Number(key.slice(key.lastIndexOf('@') + 1));
  const at = Number.isInteger(slot) && slot >= 0 ? slot : slots.length;
  if (slots[at]) return insertSlot(slots, at, kept);
  const out = [...slots];
  while (out.length <= at) out.push(null);
  out[at] = kept;
  return out;
}

/** The input is a row now: stored with the other pending rows, and in that same transaction its journal entry goes (only while it still holds this input). */
export async function releaseEntry(id: string, fp: string, db: AnyGymDB, merge: ReturnType<typeof draftsDurableMerge>): Promise<void> {
  await saveFreeingRoom(() =>
    db.transaction('rw', db.journal, db.kv, async () => {
      if (merge) await merge(db.kv);
      const now = await db.journal.get(id);
      if (now && entryFp(now) === fp) await db.journal.delete(id);
    }),
  );
}
