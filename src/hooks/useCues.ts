import { useEffect, useSyncExternalStore } from 'react';
import { cuesLoaded, loadCues, subscribeCues } from '../data/cues';

/** True once the form cues have landed (data/cues.ts); re-draws the screen then. Asks again if the first fetch failed. */
export function useCuesReady(): boolean {
  const ready = useSyncExternalStore(subscribeCues, cuesLoaded, cuesLoaded);
  useEffect(() => {
    if (!ready) void loadCues();
  }, [ready]);
  return ready;
}
