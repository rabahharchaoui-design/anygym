import { useCallback, useRef } from 'react';
import { sameSpot, type Tap } from '../lib/warmUpFold';

/** What a click carries that the same spot guard reads. */
export type SpotClick = { clientX: number; clientY: number; timeStamp: number; detail: number };

/**
 * The same spot guard (SPEC 13.3): true when this click is the second half of a double tap on the
 * spot of the last one (lib/warmUpFold sameSpot: 24 pt, 350 ms), read from the events' own times so a
 * busy page never turns one double tap into two. Only real taps count (detail > 0): a keyboard or a
 * script click has no spot and is never a repeat. Shared by Log set, the set line's check and the plan's
 * coach tips (PLAN M17).
 */
export function useSameSpotTap(): (e: SpotClick) => boolean {
  const last = useRef<Tap | null>(null);
  return useCallback((e: SpotClick) => {
    if (e.detail <= 0) return false;
    const at = { x: e.clientX, y: e.clientY, t: e.timeStamp }; // when the finger came down, not when a busy thread got to it
    if (sameSpot(last.current, at)) return true;
    last.current = at;
    return false;
  }, []);
}
