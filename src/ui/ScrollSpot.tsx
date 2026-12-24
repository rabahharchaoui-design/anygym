// PLAN POL1 (the owner's request of Dec 18): a screen shown again where it was scrolled. Drawn as the
// first thing inside a screen's scroller (an empty hidden span), so its layout effect runs before any
// other piece of the screen measures the page: the top bar's collapsed title, a list's "next row into
// view" and the first painted frame all see the restored place, with no visible jump. The rules and
// the memory are lib/scrollMemory.ts.
import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { firstVisible, forgetSpot, recallSpot, rememberSpot, resolveTop, type Spot } from '../lib/scrollMemory';
import { prefersReducedMotion } from './motion';

/** The nearest element that scrolls up and down, starting at `el` itself. */
function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let n = el; n; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY;
    if (y === 'auto' || y === 'scroll') return n;
  }
  return null;
}

/**
 * Where `el` sits in `scroller`'s content, from the layout (offsetTop), never from the screen: a sheet
 * still rising with a hint of scale (POL2) would otherwise shrink every distance and land the place short.
 */
function contentTop(el: HTMLElement, scroller: HTMLElement): number {
  const top = (n: HTMLElement | null) => {
    let y = 0;
    for (; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
    return y;
  };
  // offsetTop is the layout's own place: neither transforms nor the scroller's scrolling change it.
  return top(el) - top(scroller) - scroller.clientTop;
}

/** The longest a restore waits for rows still being drawn (a list drawn after the first frame). */
const WAIT_FOR_ROWS = 1500;

/** Shows `spot` on `scroller`, now if the page is tall enough, else as soon as it is (until a touch). Returns a cancel. */
function restore(scroller: HTMLElement, spot: Spot, attr: string, onDone: () => void): () => void {
  const anchorTop = (): number | null => {
    if (!spot.anchor) return null;
    const a = scroller.querySelector<HTMLElement>(`[${attr}="${CSS.escape(spot.anchor.key)}"]`);
    return a ? contentTop(a, scroller) : null;
  };
  const apply = (): boolean => {
    const { top, reached } = resolveTop(spot, anchorTop(), scroller.scrollHeight - scroller.clientHeight);
    if (Math.abs(scroller.scrollTop - top) >= 1) scroller.scrollTop = top;
    return reached;
  };
  if (apply()) {
    onDone();
    return () => undefined;
  }
  // Rows still coming (a long list drawn after the first frame): place it as they land, until a
  // finger, a wheel or a key takes over, or a short while has passed.
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => apply() && stop()) : null;
  for (const c of Array.from(scroller.children)) ro?.observe(c);
  const timer = window.setTimeout(() => stop(), WAIT_FOR_ROWS);
  const user = ['touchstart', 'wheel', 'pointerdown', 'keydown'] as const;
  function stop() {
    ro?.disconnect();
    window.clearTimeout(timer);
    for (const t of user) scroller.removeEventListener(t, stop);
    onDone();
  }
  for (const t of user) scroller.addEventListener(t, stop, { passive: true });
  return stop;
}

/** Keeps `route`'s place as `scroller` scrolls (once a frame), with the row at the top. Returns a detach. */
function keep(scroller: HTMLElement, route: string, attr: string, busy: () => boolean): () => void {
  let frame = 0;
  const note = () => {
    frame = 0;
    if (busy()) return;
    const top = scroller.scrollTop;
    if (top <= 0) return forgetSpot(route);
    const edge = scroller.getBoundingClientRect().top;
    const rows = scroller.querySelectorAll<HTMLElement>(`[${attr}]`);
    const i = firstVisible((k) => rows[k]!.getBoundingClientRect().bottom, rows.length, edge);
    const row = i >= 0 ? rows[i]! : null;
    const key = row?.getAttribute(attr);
    rememberSpot(route, { top, anchor: row && key ? { key, offset: contentTop(row, scroller) - top } : null });
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(note);
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    scroller.removeEventListener('scroll', onScroll);
    if (frame) cancelAnimationFrame(frame);
  };
}

type Props = {
  /** The screen's route (or another key naming exactly this list, `workout/<id>`). */
  route: string;
  /** Show the kept place now (Back, a tab switch); false: a fresh visit, which starts at the top. */
  restore: boolean;
  /** Keep the place as the page scrolls (false for a still copy, as under an edge swipe). */
  save?: boolean;
  /** The attribute naming each row (its value is the row's key). */
  anchor?: string;
};

export function ScrollSpot({ route, restore: back, save = true, anchor = 'data-scroll-anchor' }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const waiting = useRef(false);
  // Once per route: the place is shown (or, on a fresh visit, forgotten) before anything measures the page.
  useLayoutEffect(() => {
    const scroller = scrollerOf(ref.current?.parentElement ?? null);
    if (!scroller) return;
    const spot = recallSpot(route);
    if (!back) {
      if (save) forgetSpot(route);
      return;
    }
    if (!spot) return;
    waiting.current = true;
    const cancel = restore(scroller, spot, anchor, () => (waiting.current = false));
    // The top bar and anything else following the scroll hear of the new place at once.
    scroller.dispatchEvent(new Event('scroll'));
    return cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  useLayoutEffect(() => {
    const scroller = scrollerOf(ref.current?.parentElement ?? null);
    if (!scroller || !save) return;
    // While a restore still waits for rows, its clamped place is never kept over the real one.
    return keep(scroller, route, anchor, () => waiting.current);
  }, [route, save, anchor]);
  return <span ref={ref} hidden data-scroll-spot="" />;
}

/** The kept place a screen is coming back to (null on a fresh visit): a long list draws whole at once for it. */
export const ArrivalSpot = createContext<Spot | null>(null);
export const useArrivalSpot = (): Spot | null => useContext(ArrivalSpot);

/** The same tab tapped again: its screen goes back to the top (iOS) and its place is forgotten. */
export function scrollTabToTop(route: string): void {
  forgetSpot(route);
  const main = document.querySelector<HTMLElement>('main[data-scroller]');
  if (main && main.scrollTop > 0) main.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}
