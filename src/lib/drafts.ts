// The set being entered, per workout and exercise (SPEC 13.3: a reload or switching exercises
// never loses it). Holds what the user picked (weight, plates, reps) and a running hold as
// stopwatch timestamps, so the time stays right across a reload. Cleared once the set is logged.
// No weight math here: the card rebuilds the load through load.ts from what is stored.
// Split (PLAN SV2, without behavior change): the stored shape and its parser in draftStore.ts, the
// memory copy in draftState.ts, the merge inside a Log's own transaction in draftMerge.ts.
import { db as defaultDb } from '../db/schema';
import { durableRow, mirror as mirrorDurable, mirrorRow, mirrorValue, stampLocal } from './durable';
import { DRAFTS_KEY as KEY, parseStore, storage, validDraft, type DraftsBlob, type StorageLike, type Store } from './draftStore';
import { hydrated, isPhone, memoryOf, memoryValue, NO_STORAGE, read, sessionCopy, type Memory } from './draftState';
import { withLineage } from './draftLineage';
import { draftsSettled, noteDraftWrite, onlyInMemory } from './draftUnsaved';
import { confirmReplaced, noteOutdated, noteRefused, noteSeen, retryUnsaved, seeIdb, seeLocal, type IdbSeen } from './draftAutoRetry';

export type { Draft, Sent } from './draftTypes';
import type { Draft } from './draftTypes';
export { DRAFTS_KEY, isDraft, type DraftsBlob } from './draftStore';
export { draftsDurableMerge } from './draftMerge';
export { draftsUnsaved, onDraftsUnsaved } from './draftUnsaved';

/**
 * The anygym-drafts value as the app holds it right now and the durable row for it, for a write
 * that must make every pending row durable in its own transaction (PLAN 2.0c, Log set). null when
 * this storage is not mirrored (a test's own storage).
 */
export function draftsMirrorRow(s = storage()) {
  return mirrorRow(s, KEY, memoryValue(memoryOf(s)));
}

/**
 * Another tab's rows (PLAN 2.0f): before this tab writes, and when storage tells it another tab
 * did, what storage holds is merged row by row into the memory copy. A row this tab changed since
 * its last successful write (`dirty`) keeps this tab's value; any other row takes storage's when
 * that has the higher revision, is added when this tab lacks it, and is dropped when storage no
 * longer has it (logged or cleared in the other tab). So a write never replaces the whole workout
 * with this tab's possibly stale snapshot.
 */
function mergeFromStorage(m: Memory, s: StorageLike | null): void {
  if (!s || !m.session || hydrated.get(s)) return;
  let stored: Record<string, Draft> = {};
  try {
    const v = JSON.parse(s.getItem(KEY) ?? '{}') as Store;
    stored = (v && typeof v === 'object' && !Array.isArray(v) ? v[m.session] : undefined) ?? {};
  } catch {
    return;
  }
  for (const [k, d] of Object.entries(stored)) {
    if (m.dirty.has(k) || !validDraft(d)) continue;
    const mine = m.drafts.get(k);
    // Storage is the authority for a row this tab has not changed: it wins when newer, and at the same
    // revision when its contents differ (two tabs can reach the same revision on their own, PLAN 2.0i).
    if (!mine || (d.rev ?? 0) > (mine.rev ?? 0) || ((d.rev ?? 0) === (mine.rev ?? 0) && JSON.stringify(d) !== JSON.stringify(mine))) m.drafts.set(k, d);
  }
  for (const k of [...m.drafts.keys()]) if (!m.dirty.has(k) && !(k in stored)) m.drafts.delete(k);
}

// Another tab wrote the drafts: take its rows into this tab's memory copy right away.
try {
  globalThis.addEventListener?.('storage', (e) => {
    const s = storage();
    if (s && (e as StorageEvent).key === KEY) mergeFromStorage(memoryOf(s), s);
  });
} catch {
  /* no window (tests, workers) */
}

/**
 * IndexedDB holds the authoritative drafts (localStorage refused a write, refuses writes since the
 * start, or is missing, PLAN 2.0j and 2.0k): only the rows this tab changed are written, merged into
 * what IndexedDB holds in one transaction, so another tab's rows are never replaced by this tab's
 * possibly stale copy. In that same transaction the committed result (never this tab's snapshot) is
 * handed to localStorage; until localStorage has taken it, the committed IndexedDB snapshot stays
 * this tab's source (`hydrated`), so a row stored only in IndexedDB is never merged away by what an
 * older localStorage lacks (PLAN 2.0k). The committed rows then come back into this tab's copy (rows
 * it has not changed since), and a row's change is settled once stored.
 */
function persistRows(m: Memory, s: StorageLike | null): void {
  const session = m.session;
  if (!session || !m.dirty.size || !isPhone(s)) return;
  const sent = new Map<string, Draft | null>();
  for (const k of m.dirty) sent.set(k, m.drafts.get(k) ?? null);
  // An older run committing after a newer write must not hand localStorage its older rows (a reload
  // in between would show them): only the latest run publishes; IndexedDB takes every run's rows.
  const gen = (m.persist = (m.persist ?? 0) + 1);
  const again = () => void retryUnsaved(m, s);
  const local = seeLocal(s);
  let seen: IdbSeen | undefined;
  const run = async () => {
    const out = await defaultDb.transaction('rw', defaultDb.kv, async () => {
      seen = await seeIdb();
      const store = parseStore(seen.value);
      const rows = { ...(store[session] ?? {}) };
      for (const [k, d] of sent) {
        if (d) rows[k] = d;
        else delete rows[k];
      }
      if (Object.keys(rows).length) store[session] = rows;
      else delete store[session];
      const value = Object.keys(store).length ? JSON.stringify(store) : null;
      const row = durableRow(KEY, value);
      await defaultDb.kv.put(row);
      // The merged snapshot to localStorage, in the order the transactions commit (one tab at a time),
      // with the same stamp as the IndexedDB row (one write, so a restart never restores over it).
      let local: boolean | 'later' = false;
      if (s && gen !== m.persist) local = 'later';
      else if (s) {
        try {
          if (value !== null) s.setItem(KEY, value);
          else s.removeItem(KEY);
          stampLocal(s, KEY, row.at);
          local = true;
        } catch {
          local = false;
          noteOutdated(s);
        }
      }
      return { store, rows, local, seen: { value, at: row.at } };
    });
    noteSeen(m, out.seen);
    if (out.local === 'later') {
      /* a newer run publishes */
    } else if (s && out.local) hydrated.delete(s);
    else hydrated.set(s ?? NO_STORAGE, out.store);
    if (m.session !== session) return;
    for (const [k, d] of sent) if ((m.drafts.get(k) ?? null) === d) m.dirty.delete(k);
    for (const [k, d] of Object.entries(out.rows)) if (!m.dirty.has(k) && validDraft(d)) m.drafts.set(k, d);
    for (const k of [...m.drafts.keys()]) if (!m.dirty.has(k) && !(k in out.rows)) m.drafts.delete(k);
    // IndexedDB holds them now, whatever localStorage said.
    noteDraftWrite(m, 'stored', again);
  };
  void run().catch(() => {
    // Memory keeps the row (still dirty) for the next write. A newer run carries this one's rows too:
    // only its own answer counts.
    if (m.session === session) noteRefused(m, local, seen);
    if (gen === m.persist) noteDraftWrite(m, 'refused', again);
  });
}

/** Mirrors the memory copy to storage, and notes how that went (draftUnsaved.ts). False when that is not known to have worked (storage full, blocked or missing). */
function mirror(m: Memory, s: StorageLike | null): boolean {
  const ok = writeOut(m, s);
  // The phone's drafts may still land in IndexedDB; a storage that is not mirrored has no second copy.
  if (isPhone(s)) noteDraftWrite(m, 'pending', () => void retryUnsaved(m, s));
  else noteDraftWrite(m, 'refused', null);
  return ok;
}

function writeOut(m: Memory, s: StorageLike | null): boolean {
  m.local = false;
  if (s && hydrated.get(s) && isPhone(s)) {
    // IndexedDB is the authority (PLAN 2.0k): merged there first, then localStorage takes the result.
    persistRows(m, s);
    return false;
  }
  let ok = false;
  mergeFromStorage(m, s);
  const value = memoryValue(m);
  if (s) {
    let wrote = false;
    try {
      if (value !== null) s.setItem(KEY, value);
      else s.removeItem(KEY);
      wrote = true;
    } catch {
      // localStorage refused it: the IndexedDB copy alone keeps it for the next start (PLAN 1.7i),
      // row by row (PLAN 2.0j), and is the authority from then on (PLAN 2.0k).
      persistRows(m, s);
    }
    if (wrote) {
      m.local = true;
      hydrated.delete(s);
      // The IndexedDB copy is merged row by row, never replaced by this tab's snapshot (Codex 2.0k
      // #1): a tab opened before another tab's localStorage failure (never hydrated) holds a stale
      // localStorage view, and its whole snapshot would wipe a row IndexedDB alone keeps. The
      // merged result is then handed to localStorage in the same transaction (persistRows).
      if (isPhone(s)) {
        // PLAN 3.8b (bughunt 1108-0142 #2): localStorage took it, but the rows stay dirty until their
        // IndexedDB transaction commits (persistRows settles each unchanged row), so a failed commit
        // never lets the next merge or startup take the older stored copy over newer input.
        persistRows(m, s);
      } else {
        void mirrorDurable(s, KEY, undefined, undefined, value);
        m.dirty.clear();
      }
      ok = true;
    }
  } else {
    // No localStorage at all (access throws, PLAN 2.0c): the IndexedDB copy alone keeps it, also
    // a removal (null), and startup hands it back (hydrateDrafts).
    if (!hydrated.get(NO_STORAGE)) hydrated.set(NO_STORAGE, {});
    persistRows(m, null);
  }
  return ok;
}

/**
 * Startup with localStorage still refusing writes (PLAN 1.7i): the drafts' IndexedDB copy (the
 * anygym-drafts value) becomes this storage's source, so pending and restored rows stay visible
 * and Finish inspects them. Cleared by the first write localStorage takes.
 */
export function hydrateDrafts(value: string | null, s = storage()): void {
  let store: Store = {};
  try {
    const v = JSON.parse(value ?? '{}') as unknown;
    if (v && typeof v === 'object' && !Array.isArray(v)) store = v as Store;
  } catch {
    store = {};
  }
  hydrated.set(s ?? NO_STORAGE, store);
  if (s) noteOutdated(s);
  const m = memoryOf(s);
  m.session = null;
  m.drafts = new Map();
  m.dirty = new Set();
}

/**
 * TF1 follow-up (Codex bug hunt Dec 24 03:06, item 1): true while a row the user entered or checked
 * exists only in this page's memory, so a reload would lose it. A tap's localStorage copy is written
 * synchronously in the tap's own step (mirror, above), before any reload can run; only when
 * localStorage refused it does the row wait for its IndexedDB copy (rows stay dirty until that
 * commits), and only then, or when that failed too, is this true.
 */
export function draftsOnlyInMemory(s = storage()): boolean {
  return onlyInMemory(memoryOf(s));
}

export function loadDraft(sessionId: string, exerciseId: string, s = storage()): Draft | null {
  const m = memoryOf(s);
  if (m.session === sessionId) return m.drafts.get(exerciseId) ?? null;
  if (!s) {
    const d = hydrated.get(NO_STORAGE)?.[sessionId]?.[exerciseId];
    return validDraft(d) ? d : null;
  }
  const d = read(s)[sessionId]?.[exerciseId];
  return validDraft(d) ? d : null;
}

/**
 * Keeps the draft in memory at once, then mirrors it to storage. False when only memory has it. An
 * edit of the same row keeps what it replaced in the draft's lineage (draftLineage.ts, PLAN SV2).
 */
export function saveDraft(sessionId: string, exerciseId: string, draft: Draft, s = storage()): boolean {
  const m = memoryOf(s);
  const rows = sessionCopy(m, sessionId, s);
  rows.set(exerciseId, withLineage(rows.get(exerciseId), draft)); // PLAN SV2: what the row held before
  m.dirty.add(exerciseId);
  return mirror(m, s);
}

export function clearDraft(sessionId: string, exerciseId: string, s = storage()): void {
  const m = memoryOf(s);
  sessionCopy(m, sessionId, s).delete(exerciseId);
  m.dirty.add(exerciseId);
  mirror(m, s);
}

/** Every draft of this workout, key → draft (the memory copy, filled from storage once). */
export function sessionDrafts(sessionId: string, s = storage()): Map<string, Draft> {
  return new Map(sessionCopy(memoryOf(s), sessionId, s));
}

/** Several drafts at once (null clears one), mirrored to storage in one write. False when only memory has them. */
export function writeDrafts(sessionId: string, changes: ReadonlyMap<string, Draft | null>, s = storage()): boolean {
  const m = memoryOf(s);
  const copy = sessionCopy(m, sessionId, s);
  for (const [k, d] of changes) {
    if (d) copy.set(k, d);
    else copy.delete(k);
    m.dirty.add(k);
  }
  return mirror(m, s);
}

/**
 * A Log set write landed with the draft version `rev` (PLAN 1.10d). If the draft was not edited
 * since, it is cleared; if it was (weight, reps or a hold changed during the write), those edits
 * are kept under the next set's id. Returns the kept draft, or null when cleared.
 */
export function settleDraft(sessionId: string, exerciseId: string, rev: number | undefined, nextId: string, s = storage()): Draft | null {
  const now = loadDraft(sessionId, exerciseId, s);
  if (!now || now.rev === rev) {
    clearDraft(sessionId, exerciseId, s);
    return null;
  }
  const kept = { ...now, id: nextId };
  saveDraft(sessionId, exerciseId, kept, s);
  return kept;
}

/** Drops every draft of a workout (Finish). */
export function clearSessionDrafts(sessionId: string, s = storage()): void {
  const m = memoryOf(s);
  if (m.session === sessionId) {
    m.session = null;
    m.drafts = new Map();
    m.dirty = new Set();
    draftsSettled(m);
  }
  delete hydrated.get(s ?? NO_STORAGE)?.[sessionId];
  if (!s) {
    // No localStorage at all (PLAN 2.0c): the clear reaches the IndexedDB copy, so a restart never
    // brings the finished workout's drafts back.
    const left = hydrated.get(NO_STORAGE) ?? {};
    void mirrorValue(null, KEY, Object.keys(left).length ? JSON.stringify(left) : null);
    return;
  }
  const next = { ...read(s) };
  delete next[sessionId];
  const value = Object.keys(next).length ? JSON.stringify(next) : null;
  try {
    if (value !== null) s.setItem(KEY, value);
    else s.removeItem(KEY);
  } catch {
    // Memory is already clear; the IndexedDB copy drops it too.
    void mirrorValue(s, KEY, value);
    return;
  }
  void mirrorDurable(s, KEY, undefined, undefined, value);
  hydrated.delete(s);
}

/**
 * All drafts for a backup (PLAN 1.8): what storage holds, with the memory copy of the workout in
 * progress on top (memory is the source of truth while the app is open, even when storage failed).
 * Without any localStorage the drafts handed back at startup from IndexedDB are that base (PLAN
 * 2.0e), so a backup right after startup has them before any exercise was opened.
 */
export function exportDrafts(s = storage()): DraftsBlob {
  const out: DraftsBlob = {};
  const base = s ? read(s) : (hydrated.get(NO_STORAGE) ?? {});
  for (const [sid, per] of Object.entries(base)) {
    const valid = Object.entries(per ?? {}).filter(([, d]) => validDraft(d));
    if (valid.length) out[sid] = Object.fromEntries(valid);
  }
  const m = memoryOf(s);
  if (m.session) {
    if (m.drafts.size) out[m.session] = Object.fromEntries(m.drafts);
    else delete out[m.session];
  }
  return out;
}

/** The anygym-drafts value `replaceDrafts(blob)` stores (null: none), for the durable copy (PLAN 1.7i). */
export function draftsValue(blob: DraftsBlob): string | null {
  const sessions = Object.entries(blob).filter(([, per]) => Object.keys(per).length > 0);
  return sessions.length ? JSON.stringify(Object.fromEntries(sessions)) : null;
}

/**
 * Restore (PLAN 1.8): replaces every draft with the backup's (an empty blob clears them). The memory
 * copy is dropped so the next read fills from what was written. False when storage could not take it
 * (the memory copy of the backup's workout in progress still holds the drafts for this session).
 */
export function replaceDrafts(blob: DraftsBlob, s = storage()): boolean {
  const m = memoryOf(s);
  m.session = null;
  m.drafts = new Map();
  m.dirty = new Set();
  m.local = false;
  draftsSettled(m);
  const sessions = Object.entries(blob).filter(([, per]) => Object.keys(per).length > 0);
  if (sessions.length === 1) {
    const [sid, per] = sessions[0]!;
    m.session = sid;
    m.drafts = new Map(Object.entries(per));
    // Not yet known to be stored: kept by this tab until a write lands (PLAN 2.0f).
    m.dirty = new Set(Object.keys(per));
  }
  hydrated.delete(s ?? NO_STORAGE);
  const value = sessions.length ? JSON.stringify(Object.fromEntries(sessions)) : null;
  if (!s) {
    // No localStorage at all (PLAN 2.0c): the IndexedDB copy holds them for the next start.
    if (value !== null) hydrated.set(NO_STORAGE, JSON.parse(value) as Store);
    void confirmReplaced(null, mirrorValue(null, KEY, value));
    return sessions.length === 0;
  }
  try {
    if (value !== null) s.setItem(KEY, value);
    else s.removeItem(KEY);
  } catch {
    void confirmReplaced(s, mirrorValue(s, KEY, value));
    return false;
  }
  m.local = true;
  void mirrorDurable(s, KEY, undefined, undefined, value);
  return true;
}
