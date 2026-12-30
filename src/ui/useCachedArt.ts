import { useMemo } from 'react';
import { usePhotos } from '../hooks/usePhotos';

/**
 * PLAN M18b: a picture that is not in the offline precache (the badge art, the city stamp, PLAN R4).
 * The demo photos' rule for one picture (hooks/usePhotos): online it loads as usual; offline it is only
 * ever drawn from the cache, so a picture the phone never kept is not asked for, no load fails, and the
 * caller shows its words instead (null) until the phone is back online, when it is drawn. 'wait' while
 * the cache is being asked (the slot keeps its size).
 */
export function useCachedArt(url: string): string | null | 'wait' {
  const photos = usePhotos(useMemo(() => [[url]], [url]));
  if (photos.kind === 'net') return url;
  if (photos.kind === 'checking') return 'wait';
  return photos.kind === 'cache' ? photos.urls[0]! : null;
}
