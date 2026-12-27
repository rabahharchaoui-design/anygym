// Start right after a gym or a day was picked (the owner's decision of Dec 27): the double tap guard
// (lib/tapGuard) drops only the second half of a double tap on that row; a tap on Start further off waits. Start shows it is pressed at once, waits until the
// guard's window ends, then acts, once. Nothing fires when the button goes away,
// a sheet opens, another control is tapped first (a tab: its screen may be drawn after the wait) or the app is
// left (hidden, closed, another window): coming back never finds a workout started.
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { onSheetOpen } from '../ui/sheetStack';
import { guardLeft } from '../ui/swallowTap';

/** `press` for the onClick of a button marked data-waits; `waiting` for its pressed look. */
export function useWaitOutGuard(fn: () => void): { press: (e: MouseEvent) => void; waiting: boolean } {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waiting, setWaiting] = useState(false);
  const own = useRef<Element | null>(null);
  useEffect(() => {
    const stop = () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
    const cancel = () => {
      stop();
      setWaiting(false);
    };
    const off = onSheetOpen(cancel);
    const onClick = (e: Event) => {
      const at = e.target instanceof Element ? e.target.closest('button, a') : null;
      if (timer.current !== null && at && at !== own.current) cancel();
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') cancel();
    };
    window.addEventListener('click', onClick, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', cancel);
    window.addEventListener('blur', cancel);
    return () => {
      off();
      window.removeEventListener('click', onClick, true);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', cancel);
      window.removeEventListener('blur', cancel);
      stop();
    };
  }, []);
  const press = useCallback((e: MouseEvent) => {
    if (timer.current !== null) return;
    const left = guardLeft(e);
    if (left <= 0) return fnRef.current();
    own.current = e.currentTarget as Element;
    setWaiting(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setWaiting(false);
      fnRef.current();
    }, left);
  }, []);
  return { press, waiting };
}
