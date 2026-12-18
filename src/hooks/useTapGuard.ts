import { useCallback, useMemo, useRef } from 'react';

/** Toggles ignore a second tap within this window, so a double tap never undoes itself (SPEC 13.3). */
export const TAP_GUARD_MS = 350;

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

