import { useLayoutEffect, type RefObject } from 'react';

/**
 * Q4 follow-up (coordinator, Dec 11): the top card's name, info button and sets line are always whole.
 * Reads the height they take on the top card (name row, sets line, the face's own padding) and hands it
 * to the deck as --face-head, so its minimum room (Curate.module.css roomy) holds the photo at its
 * floor plus all of them; past that the page scrolls. Read again when the card or the text size changes.
 */
export function useFaceRoom(root: RefObject<HTMLElement | null>, again: unknown) {
  useLayoutEffect(() => {
    const el = root.current;
    const top = el?.querySelector<HTMLElement>('[data-top]');
    const name = top?.querySelector<HTMLElement>('[data-testid="deck-name"]');
    const row = name?.parentElement;
    const sets = top?.querySelector<HTMLElement>('[data-testid="deck-sets"]');
    const body = row?.parentElement;
    if (!el || !top || !row || !body) return;
    const look = () => {
      const s = getComputedStyle(body);
      const gap = sets ? parseFloat(s.rowGap) || 0 : 0;
      const need = row.offsetHeight + gap + (sets?.offsetHeight ?? 0) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + top.offsetHeight - top.clientHeight;
      const v = `${Math.ceil(need)}px`;
      if (el.style.getPropertyValue('--face-head') !== v) el.style.setProperty('--face-head', v);
    };
    look();
    // Written on the next frame: a write inside the observer's own callback would be a resize loop.
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    });
    ro.observe(row);
    if (sets) ro.observe(sets);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [again]); // eslint-disable-line react-hooks/exhaustive-deps
}
