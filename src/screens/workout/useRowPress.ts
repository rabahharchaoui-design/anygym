import { useEffect, useRef, type RefObject } from 'react';
import { watchLetGo } from '../../hooks/letGo';

/** Hold this long without moving for the row's menu. */
const LONG_PRESS_MS = 480;
/** The hold shows after this long. */
const DIM_MS = 120;

/**
 * A set row's long press: the row shrinks a touch and dims (critic P8), then `onHeld` runs. It never
 * outlives its finger: `end` stops it, and so does the lift landing anywhere else on the page (`onLetGo`).
 */
export function useRowPress(hostRef: RefObject<HTMLElement | null>) {
  const timers = useRef<number[]>([]);
  const unwatch = useRef<(() => void) | null>(null);

  const end = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    unwatch.current?.();
    unwatch.current = null;
    if (hostRef.current) delete hostRef.current.dataset.pressing;
  };
  const start = (pointerId: number, onHeld: () => void, onLetGo: () => void) => {
    end();
    unwatch.current = watchLetGo(pointerId, () => {
      end();
      onLetGo();
    });
    timers.current = [
      window.setTimeout(() => {
        if (hostRef.current) hostRef.current.dataset.pressing = '';
      }, DIM_MS),
      window.setTimeout(() => {
        end();
        onHeld();
      }, LONG_PRESS_MS),
    ];
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => end, []);
  return { start, end };
}
