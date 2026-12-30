// PLAN R6 (7): a save that finds the phone's storage full. Room is made by freeing what can be fetched
// again (cached pictures) once, and the save is tried once more: the user's own data always wins over
// a cache. Anything else, or a second failure, goes on to the caller's error path unchanged.

import { freePhotoCache } from './photoWarm';

const named = (e: unknown): string | undefined => (e && typeof e === 'object' && 'name' in e && typeof e.name === 'string' ? e.name : undefined);

/** A QuotaExceededError, also as Dexie wraps it (its `inner` error; the `failures` of a bulk write). */
export function isStorageFull(e: unknown): boolean {
  if (named(e) === 'QuotaExceededError') return true;
  const inner = e && typeof e === 'object' && 'inner' in e ? e.inner : undefined;
  const failures = e && typeof e === 'object' && 'failures' in e && Array.isArray(e.failures) ? e.failures : [];
  return [inner, ...failures].some((x) => named(x) === 'QuotaExceededError');
}

/** Runs `save`; when the storage is full, awaits `free` (by default the picture cache; its own failure ignored) and runs `save` once more. */
export async function saveFreeingRoom<T>(save: () => Promise<T>, free: () => Promise<unknown> = freePhotoCache): Promise<T> {
  try {
    return await save();
  } catch (e) {
    if (!isStorageFull(e)) throw e;
    await free().catch(() => undefined);
    return save();
  }
}
