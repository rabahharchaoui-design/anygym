import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { DUR, EASE_CSS, PAGE, prefersReducedMotion } from './motion';

/** The page underneath at progress p (0 covered, 1 home): the shared page transition, followed by the finger. */
const underAt = (w: number, p: number) => `translate3d(${-0.3 * w * (1 - p)}px,0,0) scale(${1 - (1 - PAGE.scale) * (1 - p)})`;
import styles from './EdgeSwipe.module.css';

type Props = {
  /** The pushed screen that follows the finger. */
  layerRef: RefObject<HTMLElement | null>;
  /** Goes back for real once the swipe finishes (no second animation). */
  onBack: () => void;
  /** The screen underneath, drawn only while swiping. */
  under: () => ReactNode;
};

const EDGE_EASE = EASE_CSS.drawer;
/** A finger that stays within this many px is a tap (as in the deck and the set rows); past it, the larger move names the gesture. */
const TAP_SLOP = 8;

type Swipe = { id: number; x0: number; y0: number; t0: number; w: number; dx: number; axis: 'x' | 'y' | null; samples: Array<[number, number]> };

/** The gesture's axis (null: still a tap), named once: a finger that went up or down never taps or swipes back, wherever it lifts. */
function axisOf(d: Swipe, e: ReactPointerEvent): Swipe['axis'] {
  const x = Math.abs(e.clientX - d.x0);
  const y = Math.abs(e.clientY - d.y0);
  if (!d.axis && Math.max(x, y) > TAP_SLOP) d.axis = x > y ? 'x' : 'y';
  return d.axis;
}

/** The strip's own scroll starts here, half way down its empty runway (EdgeSwipe.module.css). */
const RUNWAY_MIDDLE = 50_000;

/** The nearest element from `el` up that a finger can scroll up and down. */
function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  while (el && !(el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  return el;
}

/**
 * Interactive back swipe from the left edge (SPEC 23.1): the pushed screen follows the finger
 * over the previous one (30% left, dimmed, coming back into place), then finishes or cancels by
 * distance and velocity. A plain tap on the thin edge strip passes through to what is under it.
 * A finger that goes up or down scrolls: the strip lies beside the page, not in it, so the browser
 * scrolls the strip's empty runway (momentum and all) and the page under the finger follows.
 */
export function EdgeSwipe({ layerRef, onBack, under }: Props) {
  const [active, setActive] = useState(false);
  const underRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Swipe | null>(null);
  const settling = useRef(false);
  const page = useRef<HTMLElement | null>(null);
  const scrolled = useRef(0);
  useLayoutEffect(() => {
    if (stripRef.current) stripRef.current.scrollTop = RUNWAY_MIDDLE;
  }, []);

  const onScroll = () => {
    const at = stripRef.current?.scrollTop ?? 0;
    page.current?.scrollBy(0, at - scrolled.current);
    scrolled.current = at;
  };

  /** What lies under the strip there. An icon (an SVG element has no click()) counts as its HTML parent. */
  const beneath = (e: ReactPointerEvent): HTMLElement | null => {
    const strip = stripRef.current;
    if (strip) strip.style.pointerEvents = 'none';
    let target = document.elementFromPoint(e.clientX, e.clientY);
    while (target && !(target instanceof HTMLElement)) target = target.parentElement;
    if (strip) strip.style.pointerEvents = '';
    return target;
  };

  const place = (dx: number, w: number) => {
    const layer = layerRef.current;
    const p = Math.min(1, dx / w);
    // Asked at every move, so a change of the setting counts at once. Reduce Motion: nothing moves, the
    // pushed screen fades as the finger goes (SPEC 13.2).
    const reduce = prefersReducedMotion();
    if (layer) {
      layer.style.transform = reduce ? '' : `translate3d(${dx}px,0,0)`;
      layer.style.opacity = reduce ? String(1 - p) : '';
      layer.style.boxShadow = 'var(--shadow-push)';
    }
    if (underRef.current) underRef.current.style.transform = reduce ? '' : underAt(w, p);
    if (shadeRef.current) shadeRef.current.style.opacity = String((1 - PAGE.dim) * (1 - p));
  };

  const reset = () => {
    const layer = layerRef.current;
    if (layer) {
      layer.getAnimations().forEach((a) => a.cancel());
      layer.style.transform = '';
      layer.style.opacity = '';
      layer.style.boxShadow = '';
    }
    settling.current = false;
    setActive(false);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current || settling.current || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    page.current = scrollerOf(beneath(e));
    const w = layerRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), w, dx: 0, axis: null, samples: [[e.clientX, performance.now()]] };
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (axisOf(d, e) !== 'x') return;
    d.dx = Math.max(0, e.clientX - d.x0);
    d.samples.push([e.clientX, performance.now()]);
    if (d.samples.length > 6) d.samples.shift();
    if (!active) setActive(true);
    place(d.dx, d.w);
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (axisOf(d, e) !== 'x') {
      if (d.axis || performance.now() - d.t0 >= 400) return;
      // A tap, not a swipe: hand it to whatever is under the strip.
      beneath(e)?.click();
      return;
    }
    const [x1, t1] = d.samples[0]!;
    const [x2, t2] = d.samples[d.samples.length - 1]!;
    const velocity = t2 > t1 ? (x2 - x1) / (t2 - t1) : 0; // px per ms
    const finish = d.dx > d.w * 0.4 || (velocity > 0.45 && d.dx > 16);
    settle(finish, d);
  };

  const settle = (finish: boolean, d: { dx: number; w: number }) => {
    const layer = layerRef.current;
    const reduce = prefersReducedMotion();
    if (!layer) return reset();
    settling.current = true;
    const to = finish ? d.w : 0;
    const duration = reduce ? DUR.reduced : Math.max(140, Math.min(260, (Math.abs(to - d.dx) / d.w) * 300));
    const opts: KeyframeAnimationOptions = { duration, easing: EDGE_EASE, fill: 'forwards' };
    const p0 = Math.min(1, d.dx / d.w);
    const p1 = finish ? 1 : 0;
    const anim = layer.animate(reduce ? [{ opacity: 1 - p0 }, { opacity: 1 - p1 }] : [{ transform: `translate3d(${d.dx}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], opts);
    if (!reduce) underRef.current?.animate([{ transform: underAt(d.w, p0) }, { transform: underAt(d.w, p1) }], opts);
    shadeRef.current?.animate([{ opacity: (1 - PAGE.dim) * (1 - p0) }, { opacity: (1 - PAGE.dim) * (1 - p1) }], opts);
    anim.onfinish = () => {
      if (finish) {
        onBack();
        // The pushed screen is replaced by the one underneath; clear anything left on a reused layer.
        requestAnimationFrame(reset);
      } else reset();
    };
  };

  return (
    <>
      {active && (
        <div className={styles.under} ref={underRef} aria-hidden="true" {...{ inert: '' }}>
          {under()}
          <div className={styles.shade} ref={shadeRef} />
        </div>
      )}
      <div
        ref={stripRef}
        className={styles.strip}
        data-testid="edge-swipe"
        // A plain tap here goes to what is under the strip (onUp): checkers look through it.
        data-tap-through="true"
        aria-hidden="true"
        tabIndex={-1}
        onScroll={onScroll}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => {
          const d = drag.current;
          if (!d || e.pointerId !== d.id) return;
          drag.current = null;
          if (d.axis === 'x') settle(false, d);
        }}
      />
    </>
  );
}
