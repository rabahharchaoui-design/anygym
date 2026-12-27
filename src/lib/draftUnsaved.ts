// Whether something typed in a workout has no stored copy anywhere (neither localStorage nor
// IndexedDB holds it, so closing the app would lose it), and when to try again while that is so (what
// such a try may write: draftAutoRetry.ts).
// drafts.ts says how each write went; the workout shows the answer (screens/workout/UnsavedNotice.tsx).
// One store holding the values is enough: a refusal by the other alone is never told.
import { memoryOf, type Memory } from './draftState';
import { storage } from './draftStore';

/** The waits between tries while no store holds a change; the last one repeats. */
export const RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000] as const;
/** Coming back fires several events at once (pageshow, visible, online): one try for all of them. */
const SAME_RETURN_MS = 1_000;

/** How a write of the drafts went: still on its way to IndexedDB, taken by it, or refused by both stores. */
export type DraftWrite = 'pending' | 'stored' | 'refused';

const listeners = new Set<() => void>();

/** Called whenever the answer of draftsUnsaved changes. Returns the unsubscribe. */
export function onDraftsUnsaved(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** True while something typed is known to be only in memory. A write still on its way does not count yet. */
export const draftsUnsaved = (s = storage()): boolean => memoryOf(s).unsaved;

/** A changed row (also a cleared one) that no store has taken. */
export const onlyInMemory = (m: Memory): boolean => m.dirty.size > 0 && !m.local;

function tell(m: Memory, unsaved: boolean): void {
  if (m.unsaved === unsaved) return;
  m.unsaved = unsaved;
  for (const fn of [...listeners]) fn();
}

/** Warned about only when a value could be lost: a cleared row that is not stored yet loses nothing. */
const tellNow = (m: Memory) => tell(m, onlyInMemory(m) && [...m.dirty].some((k) => m.drafts.has(k)));

const watches = new WeakMap<Memory, () => void>();

/** Nothing is waiting any more (stored, or the drafts were dropped): no warning, no retry. */
export function draftsSettled(m: Memory): void {
  watches.get(m)?.();
  watches.delete(m);
  tell(m, false);
}

/** After every write of the drafts. `retry` (draftAutoRetry.ts) tries again on its own; null for a storage that is not the phone's. */
export function noteDraftWrite(m: Memory, how: DraftWrite, retry: (() => void) | null): void {
  if (!onlyInMemory(m)) return draftsSettled(m);
  if (how === 'refused') tellNow(m);
  // IndexedDB answers: what is left is a newer change, with its own time to land.
  if (how === 'stored') {
    watches.get(m)?.();
    watches.delete(m);
    if (m.unsaved) tellNow(m);
  }
  if (retry && !watches.has(m)) watches.set(m, watch(m, retry));
}

/** Tries again after each wait, and when the app comes back or the signal does. Returns the stop. */
function watch(m: Memory, retry: () => void): () => void {
  let tries = 0;
  let last = 0;
  let timer: ReturnType<typeof setTimeout>;
  const again = () => {
    if (!onlyInMemory(m)) return draftsSettled(m);
    last = Date.now();
    retry();
  };
  const arm = () => {
    timer = setTimeout(() => {
      // A write that has not answered in all this time is as good as refused.
      tellNow(m);
      tries++;
      arm();
      again();
    }, RETRY_MS[Math.min(tries, RETRY_MS.length - 1)]);
  };
  const back = () => {
    if (globalThis.document?.visibilityState !== 'hidden' && Date.now() - last >= SAME_RETURN_MS) again();
  };
  arm();
  globalThis.addEventListener?.('pageshow', back);
  globalThis.addEventListener?.('online', back);
  globalThis.document?.addEventListener?.('visibilitychange', back);
  return () => {
    clearTimeout(timer);
    globalThis.removeEventListener?.('pageshow', back);
    globalThis.removeEventListener?.('online', back);
    globalThis.document?.removeEventListener?.('visibilitychange', back);
  };
}
