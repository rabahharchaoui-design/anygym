// One line of words that must never be cut (PLAN M19b, the You tab's Name row): when the words are
// wider than their box, the font size shrinks until they fit, never below `min` px. It watches the
// box, so a bigger text size or a narrower phone fits again. Only ever shrinks: a short value keeps
// the size its row gives it.
import { useLayoutEffect, type RefObject } from 'react';

/** The font size that makes `scrollWidth` fit `clientWidth`, rounded down to half a pixel. */
export function fitSize(size: number, clientWidth: number, scrollWidth: number, min: number): number {
  if (scrollWidth <= clientWidth + 0.5 || scrollWidth <= 0) return size;
  return Math.max(min, Math.floor(((size * clientWidth) / scrollWidth) * 2) / 2);
}

export function useShrinkToFit(ref: RefObject<HTMLElement | null>, text: string, min = 11) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let busy = false;
    const fit = () => {
      if (busy) return;
      busy = true;
      // A few steps at most: each one lands within half a pixel of the box.
      for (let i = 0; i < 4; i++) {
        const size = parseFloat(getComputedStyle(el).fontSize);
        const next = fitSize(size, el.clientWidth, el.scrollWidth, min);
        if (next >= size) break;
        el.style.fontSize = `${next}px`;
      }
      busy = false;
    };
    el.style.fontSize = '';
    fit();
    // Refit on the next frame, never inside the observer's own callback (no resize loop warning).
    let frame = 0;
    const later = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          fit();
        });
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, text, min]);
}
