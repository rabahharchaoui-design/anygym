import { useLayoutEffect, useState, type RefObject } from 'react';
import { pageFits } from './gesture';

/**
 * PLAN Q4: whether the page around `ref` (its closest [data-scroller]) shows whole, without scrolling,
 * looked at again whenever the page or one of its parts changes size (a notice, larger text). Off
 * (false) when `on` is false. The deck takes an up swipe only then: on a page that scrolls, a vertical
 * drag stays the page's. Everything under the deck counts (Dec 12: Quick's review list too; a page
 * that scrolls must scroll, gesture.ts pageFits).
 */
export function useFitsScreen(ref: RefObject<HTMLElement | null>, on: boolean, again: unknown): boolean {
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    const scroller = on ? ref.current?.closest<HTMLElement>('[data-scroller]') : null;
    if (!scroller) return setFits(false);
    const look = () => setFits(pageFits(scroller.scrollHeight, scroller.clientHeight));
    look();
    // Read on the next frame, never inside the observer's own callback (no resize loop).
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    });
    ro.observe(scroller);
    for (const child of Array.from(scroller.children)) ro.observe(child);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [on, again]); // eslint-disable-line react-hooks/exhaustive-deps
  return fits;
}
