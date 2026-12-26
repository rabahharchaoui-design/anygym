// A checked row whose id was saved with other values by another app context (two tabs checked the same
// row). The saved set stays; this input is kept as a row of its own, never lost (the rule of PLAN 2.0l).
// The row can be gone from this tab's drafts by then: the other tab's ✓ replaced it there. So the input
// is put back from the Log itself, or from its journal entry when that Log never came to an end. Its
// journal entry is used up in the transaction that makes the row durable, never before.
import type { AnyGymDB } from '../../db/schema';
import type { JournalEntry } from '../../db/types';
import { draftsDurableMerge, sessionDrafts, type Draft } from '../../lib/drafts';
import { sentOf } from '../../lib/sent';
import { draftFp, insertSlot, reconcileRows, successorOf, type Committed } from '../../lib/setTable';
import { saveFreeingRoom } from '../../lib/storageFull';
import { storageArg, type Deps } from '../../hooks/rowDeps';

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
 * (rows from there move down, nothing is overwritten); null when nothing changes: it is saved already
 * under a successor, or a row holds it or was edited from it. An ordinary row still to do.
 */
export function keepInput(slots: ReadonlyArray<Draft | null>, key: string, input: Draft, committed: Committed): Array<Draft | null> | null {
  const fp = draftFp(input);
  if (fp === null) return null;
  const own = slots.find((d) => d?.id === input.id);
  if (own && draftFp(own) === fp) return null;
  const at = successorFor(slots, input.id, fp, committed);
  if (at.saved || at.row >= 0) return null;
  const { submitted: _mark, ancestors: _past, ...values } = input;
  const slot = Number(key.slice(key.lastIndexOf('@') + 1));
  return place(slots, Number.isInteger(slot) && slot >= 0 ? slot : slots.length, { ...values, id: at.id });
}

/**
 * The same for an input whose own Log never came to an end (its journal entry is still there): it is a
 * set that did not save, so its row carries the mark (Finish asks, Try again saves exactly this input).
 * A row that already holds it is marked where it is; edits made to that row since the ✓ stay in it.
 */
export function keepFailedInput(slots: ReadonlyArray<Draft | null>, key: string, input: Draft, committed: Committed): Array<Draft | null> | null {
  const fp = draftFp(input);
  if (fp === null) return null;
  const mark = { submitted: input.submitted ?? input.rev ?? 0, sent: input.sent ?? sentOf(input) };
  const own = slots.findIndex((d) => d?.id === input.id && (draftFp(d) === fp || (d.submitted !== undefined && !!d.sent && draftFp({ ...d, ...d.sent }) === fp)));
  // Any other row under this id is judged first, so it moves on under a successor of its own.
  const rows = own >= 0 ? slots : (reconcileRows(slots, committed) ?? slots);
  const at = successorFor(rows, input.id, fp, committed);
  if (at.saved) return null;
  if (at.row >= 0) {
    const row = rows[at.row]!;
    return draftFp(row) === fp && row.submitted === undefined ? rows.map((d, i) => (i === at.row ? { ...row, ...mark } : d)) : null;
  }
  if (own >= 0) {
    const { ancestors: _past, ...row } = rows[own]!;
    return rows.map((d, i) => (i === own ? { ...row, ...mark, id: at.id } : d));
  }
  const kept = keepInput(rows, key, input, committed);
  return kept && kept.map((d) => (d?.id === at.id ? { ...d, ...mark } : d));
}

/** Along the successors of `id`: whether one saved this input, the row that holds it or was edited from it (-1: none), and the first free id. */
function successorFor(slots: ReadonlyArray<Draft | null>, id: string, fp: string, committed: Committed): { saved: boolean; row: number; id: string } {
  let next = successorOf(id);
  for (let n = 0; n < MAX_CHAIN; n++, next = successorOf(next)) {
    const row = slots.findIndex((d) => d?.id === next);
    if (committed.has(next) && (committed.fps?.get(next) === fp || committed.ancestors?.get(next)?.includes(fp))) return { saved: true, row, id: next };
    const held = slots[row];
    if (held && (draftFp(held) === fp || held.ancestors?.includes(fp))) return { saved: false, row, id: next };
    if (!held && !committed.has(next)) break;
  }
  return { saved: false, row: -1, id: next };
}

function place(slots: ReadonlyArray<Draft | null>, at: number, row: Draft): Array<Draft | null> {
  if (slots[at]) return insertSlot(slots, at, row);
  const out = [...slots];
  while (out.length <= at) out.push(null);
  out[at] = row;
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

/**
 * The exercises with a row that kept input its set did not take (it has a successor's id, `~1`), still to
 * do. It can be beyond the planned sets, which the counts do not know: Finish asks about it (finishAsk).
 */
export function returnedExercises(sessionId: string, deps: Deps = {}): Set<string> {
  const rows = [...sessionDrafts(sessionId, ...storageArg(deps))];
  return new Set(rows.filter(([, d]) => /~\d+$/.test(d.id) && draftFp(d) !== null).map(([key]) => key.slice(0, key.lastIndexOf('@'))));
}
