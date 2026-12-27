// PLAN POL1 (the owner's request of Dec 18): the skeleton hands over to the content instead of a hard
// swap. When the skeleton was really on screen (a cold open), the content fades in over it while a
// copy of the skeleton, in the exact box it had, fades out on top: opacity only (DUR.reveal), nothing
// moves, nothing is left on the page after. Content that is there at once (a warm screen, PLAN PERF1)
// never had a skeleton painted: it shows at once, no fade. Reduce Motion: the same short opacity fade
// (no movement), as the app's other reduced crossfades.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DUR, EASE_CSS } from './motion';
import { unname } from './unname';
import skeletonStyles from './Skeleton.module.css';
import styles from './Reveal.module.css';

export type Box = { top: number; left: number; width: number; height: number };

/** The box of the elements after `start` up to the end marker (or the parent's end), in offsetParent space. */
export function boxAfter(start: HTMLElement): Box | null {
  let top = Infinity;
  let left = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (let n = start.nextElementSibling as HTMLElement | null; n && !n.hasAttribute('data-reveal-end'); n = n.nextElementSibling as HTMLElement | null) {
    if (n.hasAttribute('data-reveal-ghost')) continue;
    top = Math.min(top, n.offsetTop);
    left = Math.min(left, n.offsetLeft);
    right = Math.max(right, n.offsetLeft + n.offsetWidth);
    bottom = Math.max(bottom, n.offsetTop + n.offsetHeight);
  }
  return top === Infinity ? null : { top, left, width: right - left, height: bottom - top };
}

/** The content's elements after `start` (up to the end marker), each faded in; `skip` keeps some as they are. */
export function fadeInAfter(start: HTMLElement, skip: (el: HTMLElement) => boolean = () => false): void {
  for (let n = start.nextElementSibling as HTMLElement | null; n && !n.hasAttribute('data-reveal-end'); n = n.nextElementSibling as HTMLElement | null) {
    if (n.hasAttribute('data-reveal-ghost') || n.hidden || skip(n) || typeof n.animate !== 'function') continue;
    const el = n;
    el.dataset.revealing = '';
    const a = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.reveal, easing: EASE_CSS.out });
    const done = () => delete el.dataset.revealing;
    a.onfinish = done;
    a.oncancel = done;
  }
}

/** A copy of a skeleton in `box`, inserted after `start`, fading out on top of the content, then gone. */
export function ghostSkeleton(start: HTMLElement, box: Box, node?: HTMLElement): void {
  const g = node ?? document.createElement('div');
  if (!node) g.className = skeletonStyles.skeleton ?? '';
  g.classList.add(styles.ghost ?? '');
  g.setAttribute('aria-hidden', 'true');
  g.setAttribute('data-reveal-ghost', '');
  Object.assign(g.style, { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` });
  start.after(g);
  if (typeof g.animate !== 'function') return g.remove();
  const a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.reveal, easing: EASE_CSS.out, fill: 'forwards' });
  a.onfinish = () => g.remove();
  a.oncancel = () => g.remove();
}

/** A skeleton up for less than this (two frames) was never really seen: its content shows at once. */
export const SEEN_MS = 34;

/**
 * Notes how long a skeleton has been up, and its box, while `waiting`. `take()` gives the box once
 * (null when it was up for less than SEEN_MS: the content then shows at once). Time, not frames: a
 * frame callback can be held back (a screen change waiting on its arriving page) while the page shows.
 */
export function useSkeletonSeen(start: { readonly current: HTMLElement | null }, waiting: boolean) {
  const seen = useRef<Box | null>(null);
  const since = useRef<number | null>(null);
  // Its box after every drawing while it waits (the page around it may still settle).
  useLayoutEffect(() => {
    if (!waiting) return;
    const el = start.current;
    seen.current = el ? boxAfter(el) : null;
    since.current ??= performance.now();
  });
  // One object for the life of the component (it is a dependency of its users' effects).
  const api = useRef({
    take(): Box | null {
      const box = since.current !== null && performance.now() - since.current >= SEEN_MS ? seen.current : null;
      since.current = null;
      seen.current = null;
      return box;
    },
  });
  return api.current;
}

type Props = {
  /** The read is not here yet: the skeleton shows. */
  waiting: boolean;
  skeleton: ReactNode;
  children: ReactNode;
};

/** A skeleton that hands over to its content (see above). Adds no box of its own: two hidden markers. */
export function Reveal({ waiting, skeleton, children }: Props) {
  const start = useRef<HTMLSpanElement>(null);
  const seen = useSkeletonSeen(start, waiting);
  const [ghost, setGhost] = useState<{ box: Box; node: ReactNode } | null>(null);
  const was = useRef(waiting);
  useLayoutEffect(() => {
    const from = was.current;
    was.current = waiting;
    if (!from || waiting) return;
    const box = seen.take();
    const el = start.current;
    if (!box || !el) return;
    fadeInAfter(el);
    setGhost({ box, node: skeleton });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  const ghostRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const g = ghostRef.current;
    if (!ghost || !g) return;
    // The copy is not the skeleton: nothing on the page says "loading" once the content is there.
    unname(g);
    const a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.reveal, easing: EASE_CSS.out, fill: 'forwards' });
    a.onfinish = () => setGhost(null);
    return () => a.cancel();
  }, [ghost]);
  return (
    <>
      <span ref={start} hidden data-reveal="" />
      {ghost && (
        <div ref={ghostRef} className={styles.ghost} aria-hidden="true" data-reveal-ghost="" style={{ top: ghost.box.top, left: ghost.box.left, width: ghost.box.width, height: ghost.box.height }}>
          {ghost.node}
        </div>
      )}
      {waiting ? skeleton : children}
      <span hidden data-reveal-end="" />
    </>
  );
}
