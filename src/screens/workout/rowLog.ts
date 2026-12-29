// Logging a pending row, durable across an app kill (PLAN 1.7h, SPEC 13.3).
//
// A pending row's draft (lib/drafts.ts, slot keyed: lib/setTable.ts rowKey) goes through:
//
//   IDLE { id, values, rev }               the user's edits; `id` is the row's stable identity
//     --✓ tapped--> SUBMITTED { submitted: rev }   stored BEFORE the write starts, with the values
//                                                   logged and (rows above) what they showed
//     --logSet commits--> COMMITTED                  the set AND its submission { id, rev } commit
//                                                   in one IndexedDB transaction
//     --reconcile--> used up (slot removed, rows below move up)   when rev === submitted rev
//                 or kept under a fresh id (IDLE)                   when edited during the write
//   SUBMITTED --write failed--> FAILED (still SUBMITTED, no write running)
//     --✓ again / Try again--> SUBMITTED (same id: one set at most)
//     --Finish without it--> IDLE (the mark is discarded explicitly)
//
// The pending write journal (PLAN 1.7i, db.journal): before logSet starts, the submitted row (id,
// draft key, version, every value) is put in IndexedDB; logSet's own transaction removes it when
// the set commits. A journal entry that is not committed is a FAILED row even when localStorage
// lost the draft or its mark: it is put back into the drafts (adoptJournal) before rows are shown
// and before Finish counts, so the row is visible again, Finish refuses, and a retry logs it once.
// Submission receipts (db.submissions) stay for the workout's lifetime (PLAN 1.7i): drafts that
// come back after an undone Finish are reconciled against them before any retry is offered.
//
// localStorage is only a mirror: reconciliation reads the committed submissions from IndexedDB,
// runs after every landed write and again before pending rows are shown (every render of the
// exercise view, so on startup too). A kill between the commit and the draft cleanup therefore
// shows the row as logged once, never as a pending row that could be logged again.
// Finish refuses while a FAILED row remains (failedRows), so a failed write is never discarded.
import { newId } from '../../db/ids';
import { AlreadyLoggedError, LogConflictError, logSet } from '../../db/workouts';
import { saveFreeingRoom } from '../../lib/storageFull';
import { payloadFp } from '../../lib/submission';
import { DRAFTS_KEY, draftsDurableMerge, isDraft, saveDraft, sessionDrafts, writeDrafts, type Draft } from '../../lib/drafts';
import { parseStore } from '../../lib/draftStore';
import type { JournalEntry } from '../../db/types';
import { retrySubmission, sentOf } from '../../lib/sent';
import { reconcileRows, rowKey, slotChanges, slotsOf, storedType, type Committed } from '../../lib/setTable';
import { logKey } from '../../lib/logQueue';
import { parts, rowsOf, storageArg, type Deps } from '../../hooks/rowDeps';
import { noteLate } from './endedUnsaved';
import { conflicts, entryFp, keepFailedInput, keepInput, releaseEntry } from './rowConflicts';
import { cancelKey, cancelledOf, committedMap, committedOf, journalOf, receiptOf, type Receipt } from '../../db/rowReceipts';

export { committedMap, committedOf, journalOf } from '../../db/rowReceipts';
export { rowsOf, type Deps } from '../../hooks/rowDeps';
export { migrateLegacyRows } from './legacyRows';

/**
 * Ids whose write landed or that the user discarded while the app runs: a journal read from before
 * that (a live query a moment behind) is never adopted again.
 */
const landedIds = new Set<string>();
/** Conflicting inputs kept as a row while the app runs (id and fingerprint): never put back a second time. */
const keptInputs = new Set<string>();

/**
 * Puts journal entries back into the drafts (PLAN 1.7i): an entry that did not commit is a failed
 * submission. Missing from the drafts (localStorage lost it), it comes back at its key (the rows
 * from that slot down move one place, nothing is overwritten); present without its submitted mark
 * (an older copy), it gets the mark back, with the newer of the two versions. Committed ids and
 * writes that landed meanwhile are skipped, except an entry whose id was saved with other values and
 * whose own Log is not running here: that input comes back as a row (rowConflicts.ts). `exerciseId` limits it to one exercise. True when
 * something changed.
 */
export function adoptJournal(
  sessionId: string,
  entries: readonly JournalEntry[],
  committed: Committed,
  deps: Deps = {},
  exerciseId?: string,
): boolean {
  const all = sessionDrafts(sessionId, ...storageArg(deps));
  const byExercise = new Map<string, Array<Draft | null>>();
  const slotsFor = (ex: string) => {
    let slots = byExercise.get(ex);
    if (!slots) byExercise.set(ex, (slots = slotsOf(all, ex)));
    return slots;
  };
  const before = new Map<string, Array<Draft | null>>();
  for (const e of entries) {
    if (e.sessionId !== sessionId || (exerciseId !== undefined && e.exerciseId !== exerciseId)) continue;
    if (conflicts(e, committed)) {
      const kept = `${sessionId}:${e.id}:${entryFp(e)}`;
      if (keptInputs.has(kept) || parts(deps).queue.pending(logKey(sessionId, e.exerciseId))) continue;
      const rows = slotsFor(e.exerciseId);
      if (!before.has(e.exerciseId)) before.set(e.exerciseId, [...rows]);
      byExercise.set(e.exerciseId, keepFailedInput(rows, e.key, { ...(e.draft as Draft), id: e.id, submitted: e.rev }, committed) ?? rows);
      keptInputs.add(kept);
      continue;
    }
    if (committed.has(e.id) || landedIds.has(`${sessionId}:${e.id}`) || !isDraft(e.draft)) continue;
    const slots = slotsFor(e.exerciseId);
    if (!before.has(e.exerciseId)) before.set(e.exerciseId, [...slots]);
    const at = slots.findIndex((d) => d?.id === e.id);
    const kept = e.draft as Draft;
    if (at >= 0) {
      const now = slots[at]!;
      if (now.submitted !== undefined) continue;
      const base = (now.rev ?? 0) >= e.rev ? now : kept;
      slots[at] = { ...base, submitted: e.rev, sent: kept.sent ?? sentOf(kept) }; // Retry saves what was journaled (SV1)
      continue;
    }
    const slot = Number(e.key.slice(e.key.lastIndexOf('@') + 1));
    const where = Number.isInteger(slot) && slot >= 0 ? slot : slots.length;
    while (slots.length < where) slots.push(null);
    if (slots[where] === null || slots[where] === undefined) slots[where] = { ...kept, submitted: e.rev };
    else slots.splice(where, 0, { ...kept, submitted: e.rev });
  }
  const changes = new Map<string, Draft | null>();
  for (const [ex, was] of before) for (const [k, d] of slotChanges(ex, was, byExercise.get(ex)!)) changes.set(k, d);
  if (!changes.size) return false;
  writeDrafts(sessionId, changes, ...storageArg(deps));
  return true;
}

/** Uses up the drafts of rows whose write committed (see the top of this file). True when something changed. */
export function reconcileExercise(sessionId: string, exerciseId: string, committed: Committed, deps: Deps = {}): boolean {
  const { makeId } = parts(deps);
  const before = rowsOf(sessionId, exerciseId, deps);
  const after = reconcileRows(before, committed, makeId);
  if (!after) return false;
  writeDrafts(sessionId, slotChanges(exerciseId, before, after), ...storageArg(deps));
  return true;
}

/** Every exercise of the workout that has row drafts. */
export function draftedExercises(sessionId: string, deps: Deps = {}): string[] {
  const out = new Set<string>();
  for (const k of sessionDrafts(sessionId, ...storageArg(deps)).keys()) {
    const at = k.lastIndexOf('@');
    if (at > 0) out.add(k.slice(0, at));
  }
  return [...out];
}

/**
 * Startup and Finish: puts failed journal entries back into the drafts, then reconciles every
 * exercise of the workout against the committed writes (receipts first, then any retry).
 */
export async function reconcileSession(sessionId: string, deps: Deps = {}): Promise<void> {
  const { db } = parts(deps);
  const { committed, journal } = await db.transaction('r', db.sets, db.submissions, db.journal, db.tombstones, async () => ({
    committed: await committedOf(sessionId, db),
    journal: await journalOf(sessionId, db),
  }));
  adoptJournal(sessionId, journal, committed, deps);
  for (const ex of draftedExercises(sessionId, deps)) reconcileExercise(sessionId, ex, committed, deps);
  // Each conflicting input is a row now: its entry goes with that row's durable copy. A failure rejects
  // (Finish then says it could not finish), so nothing is ever only in the journal behind a Finish.
  for (const e of journal) {
    if (conflicts(e, committed) && keptInputs.has(`${sessionId}:${e.id}:${entryFp(e)}`)) await releaseEntry(e.id, entryFp(e)!, db, draftsDurableMerge(...storageArg(deps)));
  }
}

/** The set a submitted draft writes, or null when it cannot be logged (no load or no count). */
function setOf(sessionId: string, exerciseId: string, d: Draft, id: string) {
  if (!d.load) return null;
  const timed = d.load.kind === 'timed';
  const count = timed ? d.seconds : d.reps;
  if (!count) return null;
  const t = storedType(d.type ?? 'normal');
  return { id, sessionId, exerciseId, ...(timed ? { seconds: count } : { reps: count }), load: d.load, kind: t.kind, failure: t.failure, rev: d.submitted ?? d.rev ?? 0, ...(d.gymId !== undefined ? { gymId: d.gymId } : {}), ...(d.sent?.at !== undefined ? { tappedAt: d.sent.at } : {}), ...(d.ancestors?.length ? { ancestors: d.ancestors } : {}) };
}

/**
 * Writes a SUBMITTED draft (already stored with its mark) through the log queue. When it lands,
 * the exercise's drafts are reconciled with it, mounted or not. `onLanded` runs right after the
 * set committed (rest timer, what comes next). Resolves false when it failed (the mark stays).
 */
export function submitRow(sessionId: string, exerciseId: string, draft: Draft, deps: Deps & { onLanded?: () => void; /** Another tab saved this row first; the input is a row of its own now. */ onConflict?: () => void } = {}): Promise<boolean> {
  const { db, queue } = parts(deps);
  const set = setOf(sessionId, exerciseId, draft, draft.id);
  if (!set) return Promise.resolve(false);
  // What actually committed under this id (PLAN 2.0k, 2.0l): another tab may have logged an older
  // revision of the same draft first, or its own input at the same revision, and that is what the
  // set holds. Reconciled against it, other input is kept (as the next row), never cleared as if it
  // had been saved. Unknown (the receipt could not be read): nothing is cleared or acknowledged here;
  // the view's next reconcile against the committed receipts decides.
  // PLAN SV2 (review E): the evidence is read the one way committedOf reads it (receiptOf): a receipt
  // without a fingerprint stands for what its set holds, else UNKNOWN_FP, never a revision alone.
  const fp = payloadFp(set);
  let landed: Receipt | null = null;
  const receipt = async () => {
    landed = await receiptOf(draft.id, db).catch(() => null);
  };
  const mine = () => landed !== null && landed.rev === set.rev && landed.fp === fp;
  return queue.submit(
    logKey(sessionId, exerciseId),
    draft.id,
    () => noteLate(sessionId, draft.id, fp, deps, async () => {
      // Journaled in IndexedDB first (PLAN 1.7i); a full phone frees pictures and tries once more (R7 4). If it fails, nothing is written and the row reports it (its mark stays, Finish refuses).
      const key = [...sessionDrafts(sessionId, ...storageArg(deps))].find(([, d]) => d.id === draft.id)?.[0] ?? rowKey(exerciseId, 0);
      const { submitted: _mark, ...values } = draft;
      landedIds.delete(`${sessionId}:${draft.id}`); // submitted again (after a discard): journaled again
      // Every pending row of the workout (the rows above and below this one, with their weights and
      // reps) is made durable in the same transaction (PLAN 2.0c), so logging a later row never
      // loses earlier pending rows even when localStorage and its mirror failed.
      // Merged row by row into what IndexedDB holds (Codex 2.0k #1), never this tab's whole snapshot.
      const pending = draftsDurableMerge(...storageArg(deps));
      await saveFreeingRoom(() => db.transaction('rw', db.journal, db.kv, async () => {
        // Given up by the user (PLAN 3.2b, possibly in another tab): never written again under this id.
        if (await db.kv.get(cancelKey(sessionId, draft.id))) throw new Error('That Log was discarded');
        await db.journal.put({ id: draft.id, sessionId, exerciseId, key, rev: set.rev, draft: values as Record<string, unknown>, at: Date.now() });
        if (pending) await pending(db.kv);
      }));
      try {
        await saveFreeingRoom(() => logSet(set, db));
      } catch (err) {
        if (err instanceof LogConflictError) {
          // Other values were logged under this id (PLAN 2.0l): that set stays, this input is kept as
          // the next row (reconciled below), and nothing is acknowledged.
          // The workout ended meanwhile: this input is in no workout and has no next row; Today says so.
          if ((await db.sessions.get(sessionId))?.endedAt !== undefined) throw err;
          // The input tapped just now is never judged superseded by that write's lineage (PLAN SV2).
          landed = { rev: err.rev, fp: err.fp };
          await keepConflicting(sessionId, exerciseId, key, draft, fp, landed, deps);
          deps.onConflict?.();
          return true;
        }
        // Logged before and deleted since: committed, so the row is used up, never logged again.
        if (!(err instanceof AlreadyLoggedError)) throw err;
        landedIds.add(`${sessionId}:${draft.id}`);
        await db.journal.delete(draft.id).catch(() => undefined);
        await receipt();
        return true;
      }
      landedIds.add(`${sessionId}:${draft.id}`);
      await receipt();
      // Only the very input this tap submitted is acknowledged (rest timer, what comes next).
      if (mine()) deps.onLanded?.();
      return true;
    }),
    (id) => {
      const got = landed as Receipt | null;
      if (got) reconcileExercise(sessionId, exerciseId, committedMap(new Map([[id, got.rev]]), new Map(got.fp !== undefined ? [[id, got.fp]] : []), new Map(got.ancestors ? [[id, got.ancestors]] : [])), deps);
    },
  );
}

/**
 * Another tab saved other values under this Log's id: this tab's rows are reconciled with that, and when
 * none of them holds this input (the other tab's ✓ replaced it), it comes back as the next row to do.
 */
async function keepConflicting(sessionId: string, exerciseId: string, key: string, draft: Draft, fp: string, saved: Receipt, deps: Deps): Promise<void> {
  const { db } = parts(deps);
  const committed = await committedOf(sessionId, db);
  reconcileExercise(sessionId, exerciseId, committedMap(new Map([[draft.id, saved.rev]]), new Map([[draft.id, saved.fp!]])), deps);
  const rows = rowsOf(sessionId, exerciseId, deps);
  const kept = keepInput(rows, key, draft, committed);
  if (kept) writeDrafts(sessionId, slotChanges(exerciseId, rows, kept), ...storageArg(deps));
  keptInputs.add(`${sessionId}:${draft.id}:${fp}`);
  // Not cleared: the row is there all the same, and Finish clears the entry (reconcileSession).
  await releaseEntry(draft.id, fp, db, draftsDurableMerge(...storageArg(deps))).catch(() => undefined);
}

export type FailedRow = { exerciseId: string; key: string; draft: Draft };

/**
 * PLAN SV5 (review): this workout's submitted rows held only in the drafts' IndexedDB copy (another
 * tab's, or one whose localStorage write failed) come into this tab's drafts the way failed journal
 * entries do (adoptJournal, at their slot, nothing overwritten). Finish's own check reads that copy;
 * from here the reconcile below judges them, so each ends saved, kept as the next row, or listed as
 * failed with Try again and "Finish without it": never a refusal this tab cannot show or resolve.
 */
async function adoptMirrorRows(sessionId: string, deps: Deps): Promise<void> {
  const { db } = parts(deps);
  const rows = parseStore((await db.kv.get(DRAFTS_KEY))?.value)[sessionId] ?? {};
  const entries: JournalEntry[] = [];
  for (const [key, d] of Object.entries(rows)) {
    const at = key.lastIndexOf('@');
    if (at <= 0 || !isDraft(d) || d.submitted === undefined) continue;
    entries.push({ id: d.id, sessionId, exerciseId: key.slice(0, at), key, rev: d.submitted, draft: d as Record<string, unknown>, at: 0 });
  }
  // No committed ids here: a row whose id holds a saved set comes in too, and the reconcile decides.
  if (entries.length) adoptJournal(sessionId, entries, committedMap(new Map(), new Map()), deps);
}

/** Rows whose Log set write did not land and is not running (after reconciling with the database). */
export async function failedRows(sessionId: string, deps: Deps = {}): Promise<FailedRow[]> {
  const { queue } = parts(deps);
  await adoptMirrorRows(sessionId, deps);
  await reconcileSession(sessionId, deps);
  const { db, makeId } = parts(deps);
  // A failed Log the user gave up (here or in another tab, before a restart or Finish then Undo) is
  // not failed any more: its stale marked copy is healed into an ordinary row under a fresh identity.
  const cancelled = await cancelledOf(sessionId, db);
  const heal = new Map<string, Draft | null>();
  const out: FailedRow[] = [];
  for (const [key, draft] of sessionDrafts(sessionId, ...storageArg(deps))) {
    const at = key.lastIndexOf('@');
    if (at <= 0 || draft.submitted === undefined) continue;
    if (cancelled.has(draft.id)) {
      const { submitted: _gone, ...rest } = draft;
      heal.set(key, { ...rest, id: makeId() });
      continue;
    }
    const exerciseId = key.slice(0, at);
    if (!queue.pending(logKey(sessionId, exerciseId))) out.push({ exerciseId, key, draft });
  }
  if (heal.size) writeDrafts(sessionId, heal, ...storageArg(deps));
  return out;
}

/**
 * Tries every failed row again, one after another, with what it submitted. Rows are found by
 * their stable draft id at each step (a landed retry moves the rows below up one slot). True only
 * when no failed row is left. Never rejects.
 */
export async function retryFailed(sessionId: string, deps: Deps = {}): Promise<boolean> {
  try {
    const ids = (await failedRows(sessionId, deps)).map((f) => f.draft.id);
    for (const id of ids) {
      const found = [...sessionDrafts(sessionId, ...storageArg(deps))].find(([, d]) => d.id === id);
      if (!found) continue; // used up meanwhile
      const [key, now] = found;
      const exerciseId = key.slice(0, key.lastIndexOf('@'));
      // A new operation (PLAN 3.2c) saving exactly what was submitted (PLAN SV1, lib/sent.ts).
      const again = retrySubmission(now, newId());
      saveDraft(sessionId, key, again.stored, ...storageArg(deps));
      await submitRow(sessionId, exerciseId, again.payload, deps);
    }
    return (await failedRows(sessionId, deps)).length === 0;
  } catch {
    return false;
  }
}

/** A failed row as the unsaved sheet showed it (PLAN 2.0k): its id and the revision it submitted. */
export type ShownRow = { id: string; submitted: number; /** The operation shown (PLAN 3.2c); absent on a mark from before. */ op?: string; /** What the sheet showed: weight, reps and the rest of the payload; absent on a mark from before. */ body?: string };

/** The weight, reps and load breakdown of a draft as one comparable string. */
const payloadOf = (d: Draft): string => JSON.stringify([d.load ?? null, d.reps ?? null, d.seconds ?? null, d.plates ?? null, d.unit ?? null, d.type ?? null]);

/** What the unsaved sheet snapshots of the failed rows it tells about. */
export const shownRows = (failed: readonly FailedRow[]): ShownRow[] => failed.map((f) => ({ id: f.draft.id, submitted: f.draft.submitted ?? 0, ...(f.draft.op !== undefined ? { op: f.draft.op } : {}), body: payloadOf(f.draft) }));

/**
 * "Finish without it": the failed rows lose their mark and their journal entries (their values
 * stay until Finish clears them). The journal goes first: if that fails, nothing is discarded.
 * `shown` (PLAN 2.0k): only the rows the user was shown, at the very revision shown; a failed Log
 * made since (another tab, or a newer revision of the same row) stays failed, so Finish asks again.
 */
export async function discardFailed(sessionId: string, deps: Deps = {}, shown?: readonly ShownRow[]): Promise<void> {
  const { db, makeId } = parts(deps);
  const all = await failedRows(sessionId, deps);
  const wanted = shown ? all.filter((f) => shown.some((x) => x.id === f.draft.id && x.submitted === f.draft.submitted && x.op === f.draft.op && (x.body === undefined || x.body === payloadOf(f.draft)))) : all;
  // Inside one transaction: a journal entry stored since at another revision is never discarded.
  const failed = await saveFreeingRoom(() => db.transaction('rw', db.journal, db.kv, async () => {
    const out: FailedRow[] = [];
    for (const f of wanted) {
      const j = await db.journal.get(f.draft.id);
      // PLAN 3.2c: only the very operation shown. Another tab can journal other input under the same
      // id and revision; its operation id differs, so it stays unresolved (Finish asks about it).
      if (j && (j.mutation || j.rev !== f.draft.submitted || (j.draft as { op?: string }).op !== f.draft.op)) continue;
      // The payload too: the same operation id can carry other weight or reps (a Retry); what the
      // sheet did not show is kept and surfaced again, never deleted.
      const seen = shown?.find((x) => x.id === f.draft.id && x.submitted === f.draft.submitted && x.op === f.draft.op)?.body;
      if (j && seen !== undefined && payloadOf(j.draft as Draft) !== seen) continue;
      if (j) await db.journal.delete(j.id);
      // The cancellation commits with the journal deletion (PLAN 3.2b), so no tab can write it again.
      await db.kv.put({ key: cancelKey(sessionId, f.draft.id), value: String(f.draft.submitted ?? 0), at: Date.now() });
      out.push(f);
    }
    return out;
  }));
  for (const f of failed) landedIds.add(`${sessionId}:${f.draft.id}`);
  const changes = new Map<string, Draft | null>();
  for (const f of failed) {
    const { submitted: _gone, ...rest } = f.draft;
    // A fresh identity: an explicit resubmission is a new Log, never the cancelled one.
    changes.set(f.key, { ...rest, id: makeId() });
  }
  if (changes.size) writeDrafts(sessionId, changes, ...storageArg(deps));
}

/**
 * Finish, before anything is counted: no new Log set starts from here (synchronously), every
 * running write lands, then the rows whose write failed are listed. When there are any, the queue
 * is open again and Finish must not go on (the drafts and the workout stay).
 */
export async function prepareFinish(sessionId: string, deps: Deps = {}): Promise<FailedRow[]> {
  const { queue } = parts(deps);
  queue.close(sessionId);
  try {
    await queue.settle(sessionId);
    const failed = await failedRows(sessionId, deps);
    if (failed.length) queue.reopen(sessionId);
    return failed;
  } catch (err) {
    queue.reopen(sessionId);
    throw err;
  }
}
