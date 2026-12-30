// A title over 28 characters takes at most two lines at any width and text size: its lines are measured before
// paint and the size steps down until two hold it, never under --text-mono-body. When even that is too big the
// second line ends in an ellipsis (TitleFit.module.css); the full text stays in the page for VoiceOver.
import { useLayoutEffect, type RefObject } from 'react';
import { observeSizeNextFrame, onFontsBeforePaint } from './observeSize';
import { biggestFit, isLongTitle } from './titleFit';
import styles from './TitleFit.module.css';

const MAX_LINES = 2;

/** The class a fitted title carries, or none: a short title is left exactly as it is. */
export const titleFitClass = (title: string): string => (isLongTitle(title) ? ` ${styles.fit}` : '');

function linesOf(el: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(el);
  return new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size;
}

export function useTitleFit(ref: RefObject<HTMLElement | null>, title: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !isLongTitle(title)) return;
    let seen = '';
    const box = () => `${el.clientWidth}x${el.clientHeight}`;
    const clear = () => {
      delete el.dataset.titleFit;
      el.style.removeProperty('--title-fit');
    };
    const fit = () => {
      // Nothing to do while hidden, or when the only change was the one this fit made.
      if (!el.clientWidth || box() === seen) return;
      clear();
      const css = getComputedStyle(el);
      const biggest = parseFloat(css.fontSize);
      const floor = parseFloat(css.getPropertyValue('--text-mono-body'));
      const take = (size: number) => el.style.setProperty('--title-fit', `${size}px`);
      el.dataset.titleFit = 'whole';
      const size = biggestFit(biggest, floor, (s) => {
        take(s);
        return el.scrollWidth <= el.clientWidth && linesOf(el) <= MAX_LINES;
      });
      take(size ?? floor);
      if (size === null) el.dataset.titleFit = 'cut';
      seen = box();
    };
    fit();
    const stopSize = observeSizeNextFrame(el, fit);
    // A name measured in the stand-in font can need a third line in Inter: it is fitted again before that is drawn.
    const stopFonts = onFontsBeforePaint((done) => {
      if (done) seen = '';
      fit();
    });
    return () => {
      stopSize();
      stopFonts();
      clear();
    };
  }, [ref, title]);
}
