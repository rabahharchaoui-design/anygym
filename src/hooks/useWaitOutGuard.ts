// Start right after a gym or a day was picked (the owner's decision of Dec 27): the double tap guard
// (lib/tapGuard) never drops that tap without a word. Start shows it is pressed at once, waits until the
// guard's window ends, then acts, once. Nothing fires when the button goes away or a sheet opens first.
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { onSheetOpen } from '../ui/sheetStack';
import { guardLeft } from '../ui/swallowTap';

/** `press` for the onClick of a button marked data-waits; `waiting` for its pressed look. */
export function useWaitOutGuard(fn: () => void): { press: (e: MouseEvent) => void; waiting: boolean } {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const stop = () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
    const off = onSheetOpen(() => {
      stop();
      setWaiting(false);
    });
    return () => {
      off();
      stop();
    };
  }, []);
  const press = useCallback((e: MouseEvent) => {
    if (timer.current !== null) return;
    const left = guardLeft(e);
    if (left <= 0) return fnRef.current();
    setWaiting(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setWaiting(false);
      fnRef.current();
    }, left);
  }, []);
  return { press, waiting };
}
