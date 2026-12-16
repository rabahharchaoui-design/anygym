// PLAN Q6: Quick's springy moments on the live screen (the deck's stamp and flip are
// components/deck/deckMoments.ts). Transform and opacity only, on WAAPI (the compositor), nothing left
// on an element afterwards, and never a lock: every tap acts while they run. Reduce Motion: each one is
// a plain DUR.reduced opacity fade, no movement (motion.ts QUICK). The springs live in motion.ts.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { EASE_CSS } from '../../ui/motion';
import { QUICK, QUICK_EASE, growTransform, type TypeBox } from '../../lib/quickMotion';

const SPRING = QUICK_EASE;
const canAnimate = (el: Element | null): el is HTMLElement => !!el && typeof (el as HTMLElement).animate === 'function';

const typeBox = (el: HTMLElement, rect = el.getBoundingClientRect()): TypeBox => {
  const cs = getComputedStyle(el);
  const font = parseFloat(cs.fontSize) || 0;
  const line = parseFloat(cs.lineHeight) || font * 1.2;
  return { left: rect.left, top: rect.top, font, line };
};

/** The tapped row's title, read before the list leaves the screen: where it is and a copy of how it looks. */
export type TitleSnap = { box: TypeBox; ghost: HTMLElement };

export function snapTitle(el: HTMLElement | null): TitleSnap | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const cs = getComputedStyle(el);
  const ghost = document.createElement('span');
  ghost.textContent = el.textContent;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.dataset.testid = 'grow-ghost';
  const s = ghost.style;
  s.position = 'fixed';
  s.left = `${rect.left}px`;
  s.top = `${rect.top}px`;
  s.margin = '0';
  s.zIndex = '50';
  s.pointerEvents = 'none';
  s.whiteSpace = 'nowrap';
  s.transformOrigin = '0 0';
  for (const p of ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'text-transform'] as const) s.setProperty(p, cs.getPropertyValue(p));
  return { box: typeBox(el, rect), ghost };
}

/**
 * 1. The tapped target's type grows into the deck title: the copy moves and scales (springy) from the
 * row onto the title's first line and fades as the real title fades in under it. The title itself
 * never moves, so its box is the same before and after. Returns a stop (Start or Back mid grow).
 */
export function playGrow(snap: TitleSnap | null, title: HTMLElement | null, reduce: boolean): () => void {
  if (!canAnimate(title)) return () => undefined;
  if (reduce || !snap) {
    const a = title.animate([{ opacity: 0 }, { opacity: 1 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out });
    return () => a.cancel();
  }
  const t = growTransform(snap.box, typeBox(title));
  document.body.appendChild(snap.ghost);
  // The copy rides the spring onto the title; the hand over (copy out, title in) is plain timing.
  const move = snap.ghost.animate([{ transform: 'translate(0px, 0px) scale(1)' }, { transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})` }], { duration: QUICK.growMs, easing: SPRING, fill: 'forwards' });
  const fade = snap.ghost.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: QUICK.growMs, fill: 'forwards' });
  const show = title.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: QUICK.growMs });
  const stop = () => {
    move.cancel();
    fade.cancel();
    show.cancel();
    snap.ghost.remove();
  };
  move.onfinish = stop;
  move.oncancel = () => snap.ghost.remove();
  return stop;
}

/**
 * 2. The muscle map fills: it scales up from QUICK.fillFrom and fades in, once, as the deck opens,
 * while its lit muscles (only the ones the catalog is sure of) fill in over the same time.
 */
export function playFill(map: HTMLElement | null, reduce: boolean): void {
  if (!canAnimate(map)) return;
  if (reduce) {
    map.animate([{ opacity: 0 }, { opacity: 1 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out });
    return;
  }
  map.animate([{ opacity: 0, transform: `scale(${QUICK.fillFrom})` }, { opacity: 1, transform: 'scale(1)' }], { duration: QUICK.fillMs, easing: SPRING });
  const lit = new Set([...map.querySelectorAll('[data-role="primary"], [data-role="secondary"]')].map((p) => p.parentElement));
  for (const g of lit) if (g && typeof g.animate === 'function') g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: QUICK.fillMs, easing: EASE_CSS.out });
}

/**
 * 5. On Start the deck collapses (it shrinks, rises toward where the first set shows and fades)
 * while the workout is saved and opened as always: decoration only, nothing waits for it. Returns an
 * undo for a failed Start: the deck is back at rest at once and the message shows.
 */
export function playCollapse(deck: HTMLElement | null, reduce: boolean): () => void {
  if (!canAnimate(deck)) return () => undefined;
  const a = reduce
    ? deck.animate([{ opacity: 1 }, { opacity: 0 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out, fill: 'forwards' })
    : deck.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0, ${-QUICK.collapseRise}px, 0) scale(${QUICK.collapseScale})` }], { duration: QUICK.collapseMs, easing: SPRING, fill: 'forwards' });
  return () => a.cancel();
}

/**
 * 4 (Reduce Motion): the minutes total, an odometer that does not roll under Reduce Motion, fades
 * to its new value instead (DUR.reduced). Never on the first draw.
 */
export function useFadeOnChange(ref: RefObject<HTMLElement | null>, value: string, reduce: boolean): void {
  const last = useRef(value);
  useLayoutEffect(() => {
    if (last.current === value) return;
    last.current = value;
    const el = ref.current;
    if (reduce && canAnimate(el)) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out });
  }, [value, reduce, ref]);
}
