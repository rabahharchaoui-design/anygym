import { useEffect, useState } from 'react';
import { cachedFrames } from '../lib/photoCache';

/**
 * PLAN M18b: a picture that is not in the offline precache (the badge art, the city stamp, PLAN R4).
 * Online it loads as usual. Offline it is only ever drawn from the cache (lib/photoCache, the demo
 * photos' rule): a picture the phone never kept is not asked for, so no failed load, and the caller
 * shows its words instead. 'wait' while the cache is being asked (the slot keeps its size).
 */
export function useCachedArt(url: string): string | null | 'wait' {
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const [kept, setKept] = useState<string | null | 'wait'>(online ? url : 'wait');
  useEffect(() => {
    if (online) return setKept(url);
    let live = true;
    void cachedFrames([[url]]).then(([hit]) => live && setKept(hit ?? null));
    return () => {
      live = false;
    };
  }, [url, online]);
  return kept;
}
