import { useCallback, useMemo, useRef } from 'react';
import { GUARD_MS } from '../lib/tapGuard';

/** Toggles ignore a second tap within this window, so a double tap never undoes itself (SPEC 13.3): the app's one double tap window. */
export const TAP_GUARD_MS = GUARD_MS;

/**
 * Wraps a handler so repeat calls within `ms` are dropped. `release()` ends the window early: a tap
 * whose work has already failed and said so (Quick's Start: "Try again") is answered by the next tap,
 * however soon it comes.
 */
export function useTapGuard<A extends unknown[]>(fn: (...args: A) => void, ms = TAP_GUARD_MS) {
  const last = useRef(-Infinity);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const guarded = useCallback(
    (...args: A) => {
      const now = performance.now();
      if (now - last.current < ms) return;
      last.current = now;
      fnRef.current(...args);
    },
    [ms],
  );
  return useMemo(() => Object.assign(guarded, { release: () => void (last.current = -Infinity) }), [guarded]);
}

/**
 * A question opened by a tap: `opened()` as it opens, then `early()` is true for the second tap of the
 * double tap that opened it, which lands on the scrim and must never close it.
 */
export function useOpenGuard(ms = TAP_GUARD_MS): { opened: () => void; early: () => boolean } {
  const at = useRef(-Infinity);
  return useMemo(() => ({ opened: () => void (at.current = performance.now()), early: () => performance.now() - at.current < ms }), [ms]);
}
