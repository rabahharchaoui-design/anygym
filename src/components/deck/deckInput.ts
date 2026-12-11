import type { MutableRefObject, PointerEvent as ReactPointerEvent, TouchEvent as ReactTouchEvent } from 'react';
import type { Drag } from './swipeTuning';

// One gesture, two ways in (PLAN 3.5v; split out of SwipeDeck.tsx in PLAN Q4, unchanged): pointer events
// (mouse, pen) and touch events (a finger; its touchstart takes over from its pointerdown). The deck
// hands in what a press, a move and a release do; this hands back the card's event handlers.

type Steps = {
  begin: (src: Drag['src'], id: number, x: number, y: number, target: Element) => void;
  move: (d: Drag, x: number, y: number, capture?: () => void) => void;
  finish: (d: Drag, cancelled: boolean) => void;
};

type El = HTMLElement;

export function deckInput(drag: MutableRefObject<Drag | null>, { begin, move, finish }: Steps) {
  const pointerDrag = (e: ReactPointerEvent<El>) => (drag.current?.src === 'pointer' && drag.current.id === e.pointerId ? drag.current : null);
  const end = (e: ReactPointerEvent<El>, cancelled: boolean) => {
    const d = pointerDrag(e);
    if (d) finish(d, cancelled);
  };
  const touchOf = (e: ReactTouchEvent<El>) => {
    const d = drag.current;
    return (d?.src === 'touch' && Array.from(e.changedTouches).find((t) => t.identifier === d.id)) || null;
  };
  const touchEnd = (e: ReactTouchEvent<El>, cancelled: boolean) => {
    if (touchOf(e) && drag.current) finish(drag.current, cancelled);
  };
  return {
    onPointerDown: (e: ReactPointerEvent<El>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      begin('pointer', e.pointerId, e.clientX, e.clientY, e.target as Element);
    },
    onPointerMove: (e: ReactPointerEvent<El>) => {
      const d = pointerDrag(e);
      if (d) move(d, e.clientX, e.clientY, () => e.currentTarget.setPointerCapture?.(e.pointerId));
    },
    onPointerUp: (e: ReactPointerEvent<El>) => end(e, false),
    onPointerCancel: (e: ReactPointerEvent<El>) => end(e, true),
    onTouchStart: (e: ReactTouchEvent<El>) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const d = drag.current;
      // The same finger's pointerdown already began this gesture: the touch stream carries it on.
      if (d?.src === 'pointer' && !d.axis) {
        d.src = 'touch';
        d.id = t.identifier;
      } else begin('touch', t.identifier, t.clientX, t.clientY, e.target as Element);
    },
    onTouchMove: (e: ReactTouchEvent<El>) => {
      const t = touchOf(e);
      if (t && drag.current) move(drag.current, t.clientX, t.clientY);
    },
    onTouchEnd: (e: ReactTouchEvent<El>) => touchEnd(e, false),
    onTouchCancel: (e: ReactTouchEvent<El>) => touchEnd(e, true),
  };
}
