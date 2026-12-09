// The drafts made durable inside a caller's own IndexedDB transaction (split from drafts.ts, PLAN SV2).
// PLAN SV2 (saving audit item 5): while localStorage refuses writes or is missing, IndexedDB is the
// drafts' authority (PLAN 2.0k) and every clean row this tab holds came from it; such a merge applies
// only this tab's dirty updates and explicit deletions, so a row removed there (logged or cleared in
// another tab) never comes back from this tab's cached copy, and leaves that copy once committed.
import Dexie from 'dexie';
import { durableRow, mirrorRow } from './durable';
import { DRAFTS_KEY, parseStore, storage, validDraft } from './draftStore';
import { hydrated, memoryOf, NO_STORAGE } from './draftState';

type KvLike = { get: (key: string) => Promise<{ value: string | null } | undefined>; put: (row: ReturnType<typeof durableRow>) => Promise<unknown> };

/**
 * The pending rows made durable inside a caller's own IndexedDB transaction (PLAN 2.0c, Log set),
 * merged row by row into what IndexedDB holds (Codex 2.0k #1): this tab's row wins when it changed
 * it since its last write; rows only another tab has stay. While localStorage works, a clean row
 * IndexedDB lacks is written too (it may live only in localStorage). null when this storage is not
 * mirrored.
 */
export function draftsDurableMerge(s = storage()): ((kv: KvLike) => Promise<void>) | null {
  const m = memoryOf(s);
  if (!m.session || !mirrorRow(s, DRAFTS_KEY, null)) return null;
  const session = m.session;
  const mine = new Map(m.drafts);
  const dirty = new Set(m.dirty);
  const authority = !s || hydrated.has(s);
  return async (kv) => {
    const store = parseStore((await kv.get(DRAFTS_KEY))?.value);
    const rows = { ...(store[session] ?? {}) };
    for (const [k, d] of mine) {
      // PLAN 2.0l (Codex 1811 #3) and 3.2b/3.2c (Codex 1105): revisions are allocated by each tab on
      // its own, so a higher one never means newer. Only rows this tab changed since its last write
      // (dirty) win; a clean row adopts what IndexedDB committed, whatever its cached revision.
      if (dirty.has(k) || (!authority && !validDraft(rows[k]))) rows[k] = d;
    }
    for (const k of dirty) if (!mine.has(k)) delete rows[k];
    if (Object.keys(rows).length) store[session] = rows;
    else delete store[session];
    await kv.put(durableRow(DRAFTS_KEY, Object.keys(store).length ? JSON.stringify(store) : null));
    if (!authority) return;
    // Once committed, this tab's clean rows follow IndexedDB (as persistRows does after its own write).
    Dexie.currentTransaction?.on('complete', () => {
      if (s ? hydrated.has(s) : true) hydrated.set(s ?? NO_STORAGE, store);
      if (m.session !== session) return;
      for (const [k, d] of Object.entries(rows)) if (!m.dirty.has(k) && validDraft(d)) m.drafts.set(k, d);
      for (const k of [...m.drafts.keys()]) if (!m.dirty.has(k) && !(k in rows)) m.drafts.delete(k);
    });
  };
}
