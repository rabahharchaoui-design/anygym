// The retry nobody asked for (draftUnsaved.ts: a timer, the app back in front, the signal back) of
// drafts both stores refused. Another tab may have gone on meanwhile, so it never writes this tab's
// copy as an ordinary change does: only a row the stores still hold exactly as they did when its
// write was refused is written, beside everything else they hold now. A row changed or removed since
// stays in this tab's memory, and the warning with it, until the lifter's own next change (drafts.ts,
// the usual rules). What cannot be read cannot be told apart: then nothing is written. A workout that
// is no longer in progress is not tried again.
import { db } from '../db/schema';
import { durableRow, localStamp, stampLocal } from './durable';
import { hydrated, isPhone, memoryOf, NO_STORAGE, type Memory } from './draftState';
import { DRAFTS_KEY as KEY, parseStore, type StorageLike, type Store } from './draftStore';
import type { Draft } from './draftTypes';
import { draftsSettled, noteDraftWrite } from './draftUnsaved';

export type LocalSeen = { raw: string | null; stamp: number };
export type IdbSeen = { value: string | null; at: number };
/** Both stores at one moment. `local` null: the phone has no localStorage. */
type Seen = { local: LocalSeen | null; idb: IdbSeen };

/** localStorage's drafts right now (null: there is none); undefined when it cannot be read. */
export function seeLocal(s: StorageLike | null): LocalSeen | null | undefined {
  if (!s) return null;
  try {
    return { raw: s.getItem(KEY), stamp: localStamp(s, KEY) };
  } catch {
    return undefined;
  }
}

/** IndexedDB's drafts right now, in the caller's transaction when it has one. Rejects when it cannot be read. */
export async function seeIdb(): Promise<IdbSeen> {
  const row = await db.kv.get(KEY);
  return { value: row?.value ?? null, at: row?.at ?? 0 };
}

/** What this tab last saw IndexedDB hold: the base of a change refused while it cannot be read. Older than the change, so it can only call more rows touched. */
const lastSeen = new WeakMap<Memory, IdbSeen>();
export const noteSeen = (m: Memory, seen: IdbSeen): void => void lastSeen.set(m, seen);

/**
 * localStorage as it stood when it refused what IndexedDB holds (drafts.ts `hydrated`): out of date from
 * then on. While nobody has written it since, it holds nothing IndexedDB lacks.
 */
const outdated = new WeakMap<object, LocalSeen>();
export function noteOutdated(s: StorageLike): void {
  const now = seeLocal(s);
  if (now) outdated.set(s, now);
  else outdated.delete(s);
}
const stillOutdated = (s: StorageLike, now: LocalSeen | null): boolean => {
  const was = outdated.get(s);
  return !!was && was.raw === now?.raw && was.stamp === now.stamp;
};

/** What the stores held when a row's write was refused, for as long as the row is not changed again. */
const bases = new WeakMap<Memory, Map<string, { draft: Draft | null; seen: Seen }>>();

/** Both stores refused the changed rows. A store never read leaves them without a base: only the lifter's change writes them. */
export function noteRefused(m: Memory, local: LocalSeen | null | undefined, idb: IdbSeen | undefined = lastSeen.get(m)): void {
  if (local === undefined || !idb) return;
  const old = bases.get(m);
  const next: NonNullable<typeof old> = new Map();
  for (const k of m.dirty) {
    const draft = m.drafts.get(k) ?? null;
    const had = old?.get(k);
    // The same change refused again: what was seen the first time counts, never a later look.
    next.set(k, had && had.draft === draft ? had : { draft, seen: { local, idb } });
  }
  bases.set(m, next);
}

/** The copy the next start would use (durable.ts restoreMirrors): IndexedDB's only when it is newer. */
const newest = ({ local, idb }: Seen): string | null => (local && local.stamp >= idb.at ? local.raw : idb.value);

/** One stored row as text, to compare; null when there is none. */
const rowIn = (value: string | null, session: string, k: string): string | null => {
  const d = parseStore(value)[session]?.[k];
  return d === undefined ? null : JSON.stringify(d);
};

/** Provably nobody touched this row in either store since `was`. */
export function untouched(was: Seen, now: Seen, session: string, k: string): boolean {
  const sameRaw = was.local?.raw === now.local?.raw;
  const sameStamp = was.local?.stamp === now.local?.stamp;
  if (sameRaw && sameStamp && was.idb.at === now.idb.at && was.idb.value === now.idb.value) return true;
  // Another tab's localStorage write whose IndexedDB copy (and stamp) is still on its way.
  if (!sameRaw && sameStamp) return false;
  const row = rowIn(newest(now), session, k);
  // No row then and none now, but something was written: it may have come and gone.
  if (row === null || row !== rowIn(newest(was), session, k)) return false;
  const kept = (before: string | null, after: string | null) => {
    const r = rowIn(after, session, k);
    return r === row || r === rowIn(before, session, k);
  };
  return kept(was.idb.value, now.idb.value) && (!now.local || kept(was.local?.raw ?? null, now.local.raw));
}

/** `rows` of the workout put into (or, null, taken out of) what a store holds. */
function withRows(value: string | null, session: string, rows: ReadonlyMap<string, Draft | null>): Store {
  const store = parseStore(value);
  const per = { ...(store[session] ?? {}) };
  for (const [k, d] of rows) {
    if (d) per[k] = d;
    else delete per[k];
  }
  if (Object.keys(per).length) store[session] = per;
  else delete store[session];
  return store;
}

type Outcome = { done: Map<string, Draft | null>; idb: boolean; local: boolean; store?: Store; seen: IdbSeen };

/** One try. Never rejects; a refusal leaves everything as it was for the next one. */
export async function retryUnsaved(m: Memory, s: StorageLike | null): Promise<void> {
  const { session, persist: run } = m;
  if (!session) return;
  // The lifter changed something since: that write is newer and answers for itself.
  const overtaken = () => m.session !== session || m.persist !== run;
  let out: Outcome | 'over' | null = null;
  try {
    out = await db.transaction('rw', db.kv, db.sessions, async (): Promise<Outcome | 'over' | null> => {
      const workout = await db.sessions.get(session);
      if (!workout || workout.endedAt !== undefined) return 'over';
      const idb = await seeIdb();
      const local = seeLocal(s);
      if (local === undefined || overtaken()) return null;
      const now: Seen = { local, idb };
      const done = new Map<string, Draft | null>();
      const send = new Map<string, Draft | null>();
      for (const k of m.dirty) {
        const mine = m.drafts.get(k) ?? null;
        const text = mine && JSON.stringify(mine);
        const base = bases.get(m)?.get(k);
        if (rowIn(idb.value, session, k) === text && rowIn(newest(now), session, k) === text) done.set(k, mine);
        else if (base && base.draft === mine && untouched(base.seen, now, session, k)) send.set(k, mine);
      }
      if (!send.size) return { done, idb: true, local: false, seen: idb };
      const store = withRows(newest(now), session, send);
      const value = Object.keys(store).length ? JSON.stringify(store) : null;
      const row = durableRow(KEY, value);
      const tookIdb = await db.kv.put(row).then(() => true, () => false);
      // While IndexedDB is the authority nothing goes to localStorage alone (PLAN 2.0k), unless that is
      // still the outdated copy: `store` is all IndexedDB holds and these rows, so nothing is lost by it.
      if (!tookIdb && (!s || (hydrated.has(s) && !stillOutdated(s, local)))) return null;
      let tookLocal = false;
      // Written over exactly what was read above, or not at all.
      if (s && !overtaken() && seeLocal(s)?.raw === local?.raw) {
        try {
          if (value !== null) s.setItem(KEY, value);
          else s.removeItem(KEY);
          stampLocal(s, KEY, row.at);
          tookLocal = true;
        } catch {
          if (tookIdb) noteOutdated(s); // refused again
        }
      }
      if (!tookIdb && !tookLocal) return null;
      for (const [k, d] of send) done.set(k, d);
      return { done, idb: tookIdb, local: tookLocal, store, seen: tookIdb ? { value, at: row.at } : idb };
    });
  } catch {
    return; // still refused, or not readable: the warning stays, the next try comes
  }
  if (out === 'over') return void (m.session === session && draftsSettled(m));
  if (out) noteSeen(m, out.seen);
  if (!out?.done.size || m.session !== session) return;
  if (out.idb) {
    if (out.store && s && out.local) hydrated.delete(s);
    else if (out.store) hydrated.set(s ?? NO_STORAGE, out.store);
    for (const [k, d] of out.done) if ((m.drafts.get(k) ?? null) === d) m.dirty.delete(k);
  } else if (!overtaken() && [...m.dirty].every((k) => out.done.has(k))) {
    if (s) hydrated.delete(s); // it holds everything now
    m.local = true; // all of it is in localStorage; the rows stay changed until IndexedDB has them (PLAN 3.8b)
  } else return;
  noteDraftWrite(m, 'stored', () => void retryUnsaved(m, s));
}

/**
 * Rows put back whole (drafts.ts replaceDrafts) that localStorage refused, once `written` (their
 * IndexedDB copy) has answered: stored there, or told as only in memory.
 */
export async function confirmReplaced(s: StorageLike | null, written: Promise<void>): Promise<void> {
  const m = memoryOf(s);
  const { session, persist: run } = m;
  if (!session) return;
  const local = seeLocal(s);
  await written;
  const idb = isPhone(s) ? await seeIdb().catch(() => undefined) : undefined;
  if (m.session !== session || m.persist !== run) return;
  for (const k of [...m.dirty]) {
    const d = m.drafts.get(k);
    if (idb && d && rowIn(idb.value, session, k) === JSON.stringify(d)) m.dirty.delete(k);
  }
  noteRefused(m, local, idb);
  noteDraftWrite(m, 'refused', isPhone(s) ? () => void retryUnsaved(m, s) : null);
}
