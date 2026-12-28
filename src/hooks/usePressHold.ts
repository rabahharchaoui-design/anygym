// A button with two answers: a tap, and a hold (the plate tray's two plates, the reps stepper's repeat).
// The hold is for a still finger: once it has slid (lib/tapGuard slidFrom), lifted or gone, the hold is over for
// that press. A touch stays captured by what it went down on, so no pointerleave says so: its moves are watched.
// The lift is one tap when it lands on the button, however the finger got there (sweaty hands wobble), and
// nothing when it lands beside it, or when the hold already did its part.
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

/** The click's finger lifted on the button (a captured drag's click comes to the button wherever it ended). */
function landedOn(e: MouseEvent): boolean {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
}

/** Returns the handlers for one button; `what` says which one, when a control has several. */
export function usePressHold<T>({ ms, onTap, onHold, onEnd }: Press<T>) {
  const timer = useRef<number>(undefined);
  const unwatch = useRef<(() => void) | null>(null);
  /** The press under way: whose finger, where it came down, whether it slid from there or became a hold. */
  const press = useRef({ id: -1, x: 0, y: 0, slid: false, held: false });

  const end = () => {
    window.clearTimeout(timer.current);
    unwatch.current?.();
    unwatch.current = null;
    onEnd?.();
  };
  const last = useRef(end);
  last.current = end;
  useEffect(() => () => last.current(), []);

  /** Another finger on the control has no say in this press. */
  const endOwn = (e: PointerEvent) => {
    if (e.pointerId === press.current.id) end();
  };

  return (what: T) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      end();
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, slid: false, held: false };
      // Near a button's edge WebKit sends the lift to what lies beside it: the hold must end with it too.
      unwatch.current = watchLetGo(e.pointerId, () => last.current());
      timer.current = window.setTimeout(() => {
        press.current.held = true;
        onHold(what);
      }, ms);
    },
    onPointerMove: (e: PointerEvent) => {
      const p = press.current;
      if (e.pointerId !== p.id || p.slid || !e.buttons || !slidFrom(p, e.clientX, e.clientY)) return;
      p.slid = true;
      end();
    },
    onPointerUp: endOwn,
    onPointerLeave: endOwn,
    onPointerCancel: endOwn,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClick: (e: MouseEvent) => {
      end();
      const { slid, held } = press.current;
      // Read once: a later click with no pointerdown of its own (iOS moves a near tap here) is not this press's.
      press.current.slid = press.current.held = false;
      // A click no finger made (VoiceOver, a keyboard) is a press of its own.
      if (!assistClick(e.detail) && (held || (slid && !landedOn(e)))) return;
      onTap(what);
    },
  });
}
