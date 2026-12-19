// PLAN MP1: the one staggered entrance. When a push (or an expand or fade) brings a new screen, its
// blocks on screen (the headline, then the supporting text, then the rows: the screen's top level
// children, a list's items one by one) rise ENTRANCE.risePx and fade in, ENTRANCE.stepMs apart.
// From the fourth block on they start together, so the whole entrance ends by 320 ms however long the
// list (under the 350 ms screen budget and the 400 ms cap). Transform and opacity only, on WAAPI (the
// compositor), nothing left on an element afterwards, every block takes taps from the first frame.
// Played once per arrival, never on a re-render, a pop or a tab switch. Reduce Motion: nothing (the
// screen change itself is already the crossfade). Sticky or fixed bars and anything with its own
// transform are left alone (headers stay put; a transform of its own would jump).
import { ENTRANCE, EASE_CSS, MOTION, prefersReducedMotion } from './motion';

/** The blocks of `root` that show on screen, in reading order (at most ENTRANCE.maxItems). */
export function entranceItems(root: Element, viewBottom: number): HTMLElement[] {
  const items: HTMLElement[] = [];
  const walk = (el: Element): boolean => {
    for (const c of el.children) {
      if (items.length >= ENTRANCE.maxItems) return false;
      // PLAN POL1: a skeleton's copy fading out over the screen stays exactly where it was.
      if (!(c instanceof HTMLElement) || c.hasAttribute('data-reveal-ghost')) continue;
      const r = c.getBoundingClientRect();
      if (!r.height || !r.width) continue;
      if (r.top >= viewBottom) return false;
      const cs = getComputedStyle(c);
      if (cs.position === 'sticky' || cs.position === 'fixed' || cs.transform !== 'none' || cs.display === 'contents') continue;
      const list = c.tagName === 'UL' || c.tagName === 'OL' || c.getAttribute('role') === 'list';
      if (list) {
        if (!walk(c)) return false;
      } else items.push(c);
    }
    return true;
  };
  walk(root);
  return items;
}

/** Plays the entrance on the screen in `layer` (the page's scroller); returns how many blocks moved. */
export function playEntrance(layer: HTMLElement | null): number {
  if (!layer || prefersReducedMotion()) return 0;
  // PLAN POL1: hidden markers (a scroll place, a skeleton handoff) are never part of the screen.
  const shown = (el: Element | null | undefined) => (el ? Array.from(el.children).filter((c) => !(c as HTMLElement).hidden) : []);
  let screen: Element | undefined = shown(shown(layer)[0])[0];
  // A screen wrapped in one box: its blocks are inside.
  for (let n = 0; screen && shown(screen).length === 1 && n < 3; n++) screen = shown(screen)[0];
  if (!screen) return 0;
  const items = entranceItems(screen, layer.getBoundingClientRect().bottom);
  items.forEach((el, i) => {
    if (typeof el.animate !== 'function') return;
    el.animate([{ opacity: 0, transform: `translateY(${ENTRANCE.risePx}px)` }, { opacity: 1, transform: 'translateY(0)' }], {
      duration: ENTRANCE.itemMs,
      delay: Math.min(i, ENTRANCE.maxSteps) * ENTRANCE.stepMs,
      easing: EASE_CSS.out,
      fill: 'backwards',
    });
  });
  return items.length;
}

/**
 * PLAN MP1 after 7.3: a screen whose file is still loading (LazyScreen) has nothing to stagger when it
 * arrives. Plays at once when the blocks are there, else as soon as they are drawn, if that is within
 * the screen budget (MOTION.screenBudgetMs); after that the screen simply shows. Returns a cancel.
 */
export function playEntranceWhenDrawn(layer: HTMLElement | null): () => void {
  if (!layer || playEntrance(layer) || typeof MutationObserver === 'undefined' || prefersReducedMotion()) return () => undefined;
  const watch = new MutationObserver(() => {
    if (playEntrance(layer)) stop();
  });
  const timer = window.setTimeout(() => stop(), MOTION.screenBudgetMs);
  const stop = () => {
    watch.disconnect();
    window.clearTimeout(timer);
  };
  watch.observe(layer, { childList: true, subtree: true });
  return stop;
}
