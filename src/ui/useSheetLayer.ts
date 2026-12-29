import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { isTopSheet, pushSheet } from './sheetStack';
import { sheetHistory } from './sheetHistory';
import type { CloseBy } from './closeSheet';

/**
 * What every layer over the screen (a sheet, the full screen demo) does while it is present: it
 * registers as the top sheet, gets its own history entry (Back closes it, not the screen, SPEC
 * 13.4), moves focus in with `focusIn`, and gives focus back as soon as it starts closing. Escape
 * closes it only while it is the top one.
 */
/**
 * PLAN M17c: moving focus in and out of a sheet (and the inert it toggles) must never scroll the
 * screen under it. WebKit scrolled the exercise view to the element given focus back, even with
 * preventScroll, so the view opened 12 to 99 pt down: every screen scroller keeps its place.
 */
function keepScroll(fn: () => void): void {
  const scrollers = typeof document.querySelectorAll === 'function' ? Array.from(document.querySelectorAll<HTMLElement>('main')).map((el) => [el, el.scrollTop] as const) : [];
  fn();
  if (!scrollers.length) return;
  const back = () => {
    for (const [el, top] of scrollers) if (el.isConnected && el.scrollTop !== top) el.scrollTop = top;
  };
  back();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(back);
}

export function useSheetLayer(present: boolean, rootRef: RefObject<HTMLElement | null>, closeRef: { readonly current: (by?: CloseBy) => void }, focusIn: (root: HTMLElement) => void): void {
  useLayoutEffect(() => {
    if (!present) return;
    const root = rootRef.current!;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let unregister = () => {};
    let release = () => {};
    keepScroll(() => {
      unregister = pushSheet(root);
      release = sheetHistory().open(() => closeRef.current('back'));
      focusIn(root);
    });
    return () => {
      keepScroll(() => {
        unregister();
        release();
        if (before?.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true });
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !rootRef.current || !isTopSheet(rootRef.current)) return;
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
