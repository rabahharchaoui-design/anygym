// PLAN M18d: while a workout is open, the art of every badge it could earn is saved for offline in
// the background (lib/badges/art.ts artToWarm), into the cache the service worker keeps badge art in
// (badge-art), so a badge earned in a gym with no signal still shows its picture on the finish screen.
// About 50 KB a badge, at most the 16 not owned yet, once: kept files are skipped. Skipped offline
// and when the phone asks to save data. When the free-room step emptied the cache (lib/photoWarm
// freePhotoCache) the next workout saves them again. Nothing is shown; a file that fails is not drawn
// (ui/badges/BadgePicture falls back to its flat square).
import { useEffect } from 'react';
import { listBadges } from '../db/badges';
import { artToWarm } from '../lib/badges/art';
import { BADGE_ART_CACHE, browserWarmDeps } from '../lib/photoWarm';
import { lessData, startPlanPhotoWarm } from './useWarmPlanPhotos';

export function useWarmBadgeArt(): void {
  useEffect(() => {
    const deps = browserWarmDeps(BADGE_ART_CACHE);
    if (!deps || lessData()) return;
    let stop: (() => void) | null = null;
    let live = true;
    void listBadges().then(
      (owned) => {
        const base = import.meta.env.BASE_URL;
        const urls = artToWarm(owned.map((b) => b.id)).map((path) => new URL(`${base}${path}`, location.href).href);
        if (live && urls.length) stop = startPlanPhotoWarm(urls.join('\n'), deps);
      },
      () => undefined,
    );
    return () => {
      live = false;
      stop?.();
    };
  }, []);
}
