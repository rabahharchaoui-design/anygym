// A button with two answers: a tap, and a hold (the plate tray's two plates, the reps stepper's repeat).
// The hold never outlives its finger. A finger that slides away has given up on the button: a touch stays
// captured by what it went down on, so no pointerleave says so, and its moves are watched here instead.
import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { assistClick } from '../lib/run/hold';
import { slidFrom } from '../lib/tapGuard';
import { watchLetGo } from './letGo';

type Press<T> = {
  /** How long a still finger rests before it is a hold. */
  ms: number;
  onTap: (what: T) => void;
  onHold: (what: T) => void;
  /** The finger lifted, slid away or was lost: a repeat that `onHold` began stops here. */
  onEnd?: () => void;
};

/** Returns the handlers for one button; `what` says which one, when a control has several. */
export function usePressHold<T>({ ms, onTap, onHold, onEnd }: Press<T>) {
  const timer = useRef<number>(undefined);
  const unwatch = useRef<(() => void) | null>(null);
  const start = useRef({ x: 0, y: 0 });
  /** This press was a hold, or slid away: the click it may still bring does nothing. */
  const spent = useRef(false);

  const end = () => {
    window.clearTimeout(timer.current);
    unwatch.current?.();
    unwatch.current = null;
    onEnd?.();
  };
  const last = useRef(end);
  last.current = end;
  useEffect(() => () => last.current(), []);

  return (what: T) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      end();
      spent.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      // Near a button's edge WebKit sends the lift to what lies beside it: the hold must end with it too.
      unwatch.current = watchLetGo(e.pointerId, () => last.current());
      timer.current = window.setTimeout(() => {
        spent.current = true;
        onHold(what);
      }, ms);
    },
    onPointerMove: (e: PointerEvent) => {
      if (!e.buttons || !slidFrom(start.current, e.clientX, e.clientY)) return;
      end();
      spent.current = true;
    },
    onPointerUp: end,
    onPointerLeave: end,
    onPointerCancel: end,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClick: (e: MouseEvent) => {
      end();
      const over = spent.current;
      spent.current = false;
      // A click no finger made (VoiceOver, a keyboard) is a press of its own.
      if (over && !assistClick(e.detail)) return;
      onTap(what);
    },
  });
}
