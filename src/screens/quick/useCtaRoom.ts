import { useLayoutEffect, type RefObject } from 'react';

/**
 * PLAN Q5: Start stays pinned at the foot while the review list scrolls under the deck. The deck's part
 * of the page takes the screen less Start's own height (--cta-h on the root, read from the pinned
 * [data-bottom-cta]), so the deck is the first thing and the list is reached by scrolling. Read again
 * whenever Start's height changes (an error line, larger text).
 */
export function useCtaRoom(root: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const el = root.current;
    const cta = on ? el?.querySelector<HTMLElement>(':scope > [data-bottom-cta]') : null;
    const pinned = el?.querySelector<HTMLElement>(':scope > [data-pinned]') ?? null;
    if (!el || !cta) return;
    const set = (name: string, px: number) => {
      const v = `${Math.ceil(px)}px`;
      if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v);
    };
    // --cta-h: Start's own height (the minutes line sits on it); --pinned-h: both, the room they keep.
    const look = () => {
      set('--cta-h', cta.offsetHeight);
      set('--pinned-h', cta.offsetHeight + (pinned?.offsetHeight ?? 0));
    };
    look();
    // Written on the next frame: a write inside the observer's own callback would be a resize loop.
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    });
    ro.observe(cta);
    if (pinned) ro.observe(pinned);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}
