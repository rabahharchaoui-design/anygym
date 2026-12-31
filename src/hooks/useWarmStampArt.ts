// While a workout is open, the finish screen's city stamp (lib/stampArt.ts) is saved for offline in the
// background, as the badge art is (useWarmBadgeArt), into the cache the service worker keeps stamps in
// (stamp-art): a finish in a new town with no signal still draws it. One 66 KB file, once. Skipped
// offline and when the phone asks to save data; the words stand alone when it is not there.
import { useEffect } from 'react';
import { browserWarmDeps, STAMP_ART_CACHE } from '../lib/photoWarm';
import { CITY_STAMP } from '../lib/stampArt';
import { lessData, startPlanPhotoWarm } from './useWarmPlanPhotos';

export function useWarmStampArt(): void {
  useEffect(() => {
    const deps = browserWarmDeps(STAMP_ART_CACHE);
    if (!deps || lessData()) return;
    return startPlanPhotoWarm(new URL(`${import.meta.env.BASE_URL}${CITY_STAMP}`, location.href).href, deps);
  }, []);
}
