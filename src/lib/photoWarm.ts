// PLAN 3.6k (audit A4): save the current plan's exercise photos for offline, in the background. They
// go into the same cache, under the same URLs, that the service worker's CacheFirst rule for ex/
// reads (vite.config.ts), so a first workout in a basement shows its pictures. Gentle by design: a
// few at a time, each batch in idle time, stops when the phone goes offline or the plan changes,
// never refetches a kept photo, never throws (a photo that fails is tried again next launch).

import { forgetFrames } from './photoCache';
import { isRightKind } from './rightKind';
import { isStorageFull } from './storageFull';

/** The runtime cache of exercise photos. vite.config.ts names the same cache (a test checks it). */
export const PHOTO_CACHE = 'exercise-photos';

/** The runtime cache of M18 badge art (vite.config.ts names the same cache; PLAN M18d saves into it ahead). */
export const BADGE_ART_CACHE = 'badge-art';

/**
 * R10 (4): every picture cache the service worker keeps (vite.config.ts runtimeCaching; a test checks
 * the two agree). All can be fetched again. Never the app shell, the run's voice clips (a run offline
 * may be playing them) or the candidate move list.
 */
export const PICTURE_CACHES: readonly string[] = [PHOTO_CACHE, BADGE_ART_CACHE, 'candidate-photos'];

/** How often the picture caches were cleared for room in this visit: a save under way then stops (warmPhotos). */
let freed = 0;
export const picturesFreed = (): number => freed;

/**
 * PLAN R6 (7), R10 (4): the phone is out of room for the user's own data (a save): the kept pictures
 * go, they are fetched and kept again as they show (the service worker's purgeOnQuotaError does the
 * same on its side). True when any was there to clear; false where there is no Cache Storage.
 */
export async function freePhotoCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  freed++;
  const gone = await Promise.all(PICTURE_CACHES.map((name) => caches.delete(name).catch(() => false)));
  // Open bug Dec 8 (Grok pwa 1208-0119): an offline answer remembered before the clear points at a
  // deleted file: forget them all, so the next view asks the cache again.
  forgetFrames();
  return gone.some(Boolean);
}

/**
 * The address a photo is fetched from by the app's own saves: one the service worker's photo rules do not match, so it
 * stays out of it. A fetch cut by a lost signal then fails quietly here, not as an error in the worker,
 * and a full phone refuses this save only, without the worker emptying the plan's photos (purgeOnQuotaError).
 */
export const pastTheWorker = (url: string) => `${url}${url.includes('?') ? '&' : '?'}save`;

export interface CacheLike {
  match(url: string): Promise<unknown>;
  put(url: string, res: Response): Promise<void>;
}

export interface WarmDeps {
  open: () => Promise<CacheLike>;
  fetch: (url: string, signal?: AbortSignal) => Promise<Response>;
  /** Resolves when the phone is idle enough for the next batch. */
  idle: () => Promise<void>;
  online: () => boolean;
  /** Only files of the right kind are kept, or count as kept: a Wi-Fi sign-in page answers 200 too (rightKind.ts). */
  rightKindOnly?: boolean;
}

/** `full`: stopped because the phone has no room (a save refused, or the pictures cleared to make room). */
export type WarmResult = { saved: number; kept: number; failed: number; stopped: boolean; full?: true };

/** A save is done only when it ran to the end and every file is kept (PLAN R2); else it goes again later. */
export function warmIsDone(r: { stopped: boolean; failed?: number } | undefined): boolean {
  return !!r && !r.stopped && !(r.failed && r.failed > 0);
}

/** Fetch and keep each URL the cache does not hold yet, `batch` at a time. A phone with no room ends it quietly. */
export async function warmPhotos(urls: readonly string[], deps: WarmDeps, signal?: AbortSignal, batch = 3): Promise<WarmResult> {
  const result: WarmResult = { saved: 0, kept: 0, failed: 0, stopped: false };
  // Cleared from here on: the open cache is a deleted one, and what goes into it is not kept.
  const clears = freed;
  let full = false;
  const end = (stopped: boolean): WarmResult => {
    // A photo looked up offline before it was kept was remembered as missing: ask again next time.
    if (result.saved) forgetFrames();
    return full || freed !== clears ? { ...result, stopped: true, full: true } : { ...result, stopped };
  };
  let cache: CacheLike;
  try {
    cache = await deps.open();
  } catch {
    return { ...result, stopped: true };
  }
  const one = async (url: string) => {
    try {
      const held = await cache.match(url);
      if (held && (!deps.rightKindOnly || (await isRightKind(url, held as Response)))) {
        result.kept++;
        return;
      }
      const res = await deps.fetch(url, signal);
      // Only a whole, same origin file is kept (never an error page or a partial answer).
      const wrongKind = deps.rightKindOnly && !(await isRightKind(url, res));
      if (!res.ok || res.status !== 200 || res.type === 'opaque' || wrongKind) {
        result.failed++;
        return;
      }
      await cache.put(url, res);
      result.saved++;
    } catch (e) {
      if (isStorageFull(e)) full = true;
      result.failed++;
    }
  };
  for (let i = 0; i < urls.length; i += batch) {
    await deps.idle();
    if (signal?.aborted || !deps.online() || freed !== clears) return end(true);
    await Promise.all(urls.slice(i, i + batch).map(one));
    if (full) return end(true);
  }
  return end(false);
}

/** The phone's own deps: Cache Storage, fetch and idle time (Safari has no requestIdleCallback). */
export function browserWarmDeps(cacheName: string = PHOTO_CACHE): WarmDeps | null {
  if (typeof caches === 'undefined' || typeof fetch === 'undefined') return null;
  type IdleWindow = { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
  const ric = (globalThis as IdleWindow).requestIdleCallback;
  return {
    open: () => caches.open(cacheName),
    rightKindOnly: true,
    fetch: (url, signal) => fetch(url, { credentials: 'same-origin', signal }),
    idle: () => new Promise<void>((done) => (ric ? ric(() => done(), { timeout: 2000 }) : setTimeout(done, 300))),
    online: () => navigator.onLine !== false,
  };
}
