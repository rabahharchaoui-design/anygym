// Press and hold (SPEC 12.2): the ring fills while the finger stays down; the action happens when
// it is full, never before. Lifting early, sliding off or a cancelled touch empties it and nothing
// happens. The rules are in lib/run/hold.ts; this hook only follows the finger and the clock.
// A hold never outlives its finger: the lift can land beside the button (WebKit, near its edge), so losing
// the pointer, its lift anywhere on the page, and leaving the app each empty it too.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { assistClick, HOLD_MS, holdDone, holdFraction, holdLeft, startHold, type Hold } from '../lib/run';

export type HoldBind = {
  onClick: (e: MouseEvent<HTMLElement>) => void;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onLostPointerCapture: () => void;
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  onKeyUp: (e: KeyboardEvent<HTMLElement>) => void;
  onBlur: () => void;
  onContextMenu: (e: { preventDefault: () => void }) => void;
};

/** While a hold runs: calls `stop` when this pointer lifts anywhere, or the app is left. Returns the undo. */
function watchLetGo(pointerId: number | null, stop: () => void): () => void {
  const lifted = (e: Event) => {
    if ((e as globalThis.PointerEvent).pointerId === pointerId) stop();
  };
  // Hidden, frames stop but the clock does not: coming back would find the hold "done".
  const hidden = () => {
    if (document.visibilityState === 'hidden') stop();
  };
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', lifted, true);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', hidden);
  return () => {
    window.removeEventListener('pointerup', lifted, true);
    window.removeEventListener('pointercancel', lifted, true);
    window.removeEventListener('blur', stop);
    document.removeEventListener('visibilitychange', hidden);
  };
}

/**
 * `onAssist` (TF1-run, SPEC 13.3): a click with no press behind it (lib/run/hold.ts assistClick: VoiceOver's
 * double tap, a switch control) cannot hold, so it asks instead (HoldConfirm). Enter and Space hold
 * as before; their own click is cancelled so they never ask too.
 */
export function useHold(onDone: () => void, ms = HOLD_MS, onAssist?: () => void): { fraction: number; holding: boolean; bind: HoldBind } {
  const [fraction, setFraction] = useState(0);
  const hold = useRef<Hold | null>(null);
  const frame = useRef(0);
  const unwatch = useRef<(() => void) | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const release = useCallback(() => {
    hold.current = null;
    cancelAnimationFrame(frame.current);
    unwatch.current?.();
    unwatch.current = null;
  }, []);
  const stop = useCallback(() => {
    release();
    setFraction(0);
  }, [release]);

  const begin = useCallback(
    (x: number, y: number, pointerId: number | null) => {
      if (hold.current) return;
      hold.current = startHold(performance.now(), x, y);
      unwatch.current = watchLetGo(pointerId, stop);
      const step = () => {
        const h = hold.current;
        if (!h) return;
        const now = performance.now();
        if (holdDone(h, now, ms)) {
          stop();
          done.current();
          return;
        }
        setFraction(holdFraction(h, now, ms));
        frame.current = requestAnimationFrame(step);
      };
      frame.current = requestAnimationFrame(step);
    },
    [ms, stop],
  );

  useEffect(() => release, [release]);

  const bind: HoldBind = {
    onClick: (e) => {
      if (assistClick(e.detail)) onAssist?.();
    },
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      // The finger keeps the button even when it drifts a little, so sliding off can be judged here.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // No capture on this browser: leaving the button then simply cancels (onPointerLeave).
      }
      begin(e.clientX, e.clientY, e.pointerId);
    },
    onPointerMove: (e) => {
      if (hold.current && holdLeft(hold.current, e.clientX, e.clientY)) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onPointerLeave: (e) => {
      // A captured finger may drift (HOLD_SLOP_PX); without capture its moves are no longer heard out there.
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) stop();
    },
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!e.repeat) begin(0, 0, null);
    },
    onKeyUp: (e) => {
      if (e.key === 'Enter' || e.key === ' ') stop();
    },
    onBlur: stop,
    onContextMenu: (e) => e.preventDefault(),
  };
  return { fraction, holding: fraction > 0, bind };
}
