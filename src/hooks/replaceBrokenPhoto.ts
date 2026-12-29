// A kept demo photo of the right kind that does not draw (bad bytes inside): the service worker serves
// what it keeps first, so on its own it would never be fetched again. A fresh copy is fetched once there
// is signal and put over the kept one. The kept file is never deleted: with no fresh photo it stays.
import { forgetFrames } from '../lib/photoCache';
import { browserWarmDeps, pastTheWorker, PHOTO_CACHE } from '../lib/photoWarm';
import { isRightKind } from '../lib/rightKind';
import { warmAcrossPageHide } from './warmAcrossPageHide';

/** Each file once a visit: one that is bad on the server too is not fetched over and over. */
const asked = new Set<string>();

export function replaceBrokenPhoto(url: string, win: Parameters<typeof warmAcrossPageHide>[1] | undefined = typeof window === 'undefined' ? undefined : window): void {
  const deps = browserWarmDeps(PHOTO_CACHE);
  if (!deps || !win || asked.has(url)) return;
  asked.add(url);
  const stop = warmAcrossPageHide(async (signal) => {
    if (!deps.online()) return { stopped: true };
    // Only over a kept file: one deleted to make room is not brought back here.
    if (await caches.match(url, { cacheName: PHOTO_CACHE })) {
      const fresh = await deps.fetch(pastTheWorker(url), signal);
      if (!(await isRightKind(url, fresh))) return { stopped: false, failed: 1 }; // a sign-in page: again at the next signal
      await (await deps.open()).put(url, fresh);
      forgetFrames();
    }
    stop();
    return { stopped: false };
  }, win);
}
