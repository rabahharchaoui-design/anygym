// PLAN POL1 (the owner's request of Dec 18): a deleted row folds away and the rows below close the gap
// smoothly; Undo opens it again the same way in reverse. FLIP, transform and opacity only (PR 31's
// rule): the leaving row's copy fades and shrinks in its old place, out of the flow; the row itself
// leaves the layout at once, so everything below snaps to where a plain re-render puts it and is
// played from where it was by a transform. Nothing animates a height and nothing is left on the page
// once it has landed. Reduce Motion: nothing moves; the row is simply gone (or back, with the app's
// plain short fade). The data change itself (`change`) runs exactly when the caller asks: this only
// draws it.
import { COLLAPSE, DUR, EASE_CSS, prefersReducedMotion } from './motion';

/** What sits below `row` on its page: its next siblings, and those of every parent up to the page's scroller. */
export function moversAfter(row: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let n: HTMLElement | null = row; n && !n.hasAttribute('data-scroller') && n.tagName !== 'MAIN'; n = n.parentElement) {
    for (let s = n.nextElementSibling; s; s = s.nextElementSibling) if (s instanceof HTMLElement && !s.hidden) out.push(s);
  }
  return out;
}

const tops = (els: HTMLElement[]) => els.map((e) => e.getBoundingClientRect().top);

/** Plays each of `els` from `dy` px off its place to its place (one animation each, a new one takes over). */
const playing = new WeakMap<HTMLElement, Animation>();
function glide(els: HTMLElement[], dys: number[]): void {
  els.forEach((el, i) => {
    const dy = dys[i]!;
    if (Math.abs(dy) < 1 || typeof el.animate !== 'function') return;
    playing.get(el)?.cancel();
    el.dataset.collapseMove = '';
    const a = el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0px)' }], { duration: COLLAPSE.ms, easing: EASE_CSS.drawer });
    const done = () => {
      if (playing.get(el) === a) playing.delete(el);
      delete el.dataset.collapseMove;
    };
    a.onfinish = done;
    a.oncancel = done;
    playing.set(el, a);
  });
}

/** Holds `el` out of the flow in the box `row` has in its list (one element may be both). Returns the undo. */
function hold(el: HTMLElement, row: HTMLElement): () => void {
  const box = {
    position: 'absolute',
    top: `${row.offsetTop}px`,
    left: `${row.offsetLeft}px`,
    width: `${row.offsetWidth}px`,
    height: `${row.offsetHeight}px`,
    margin: '0',
    pointerEvents: 'none',
  };
  Object.assign(el.style, box);
  return () => Object.assign(el.style, Object.fromEntries(Object.keys(box).map((k) => [k, ''])));
}

/**
 * Takes a leaving row that Motion fades (Quick's review list) out of the flow where it is, so the rows
 * below close the gap at once. In place of Motion's own mode="popLayout", which injects a <style> the
 * CSP refuses. Returns the undo, for a row that comes back while it leaves.
 */
export const stepOut = (row: HTMLElement): (() => void) => hold(row, row);

/** A copy of `row` in its place, out of the flow, never a part of the data (no ids, no taps, hidden from assistive tech). */
function ghostOf(row: HTMLElement): HTMLElement {
  const g = row.cloneNode(true) as HTMLElement;
  for (const n of [g, ...Array.from(g.querySelectorAll<HTMLElement>('[data-testid],[id]'))]) {
    n.removeAttribute('data-testid');
    n.removeAttribute('id');
  }
  for (const a of ['data-set-id', 'data-scroll-anchor', 'data-row']) g.removeAttribute(a);
  g.setAttribute('aria-hidden', 'true');
  g.setAttribute('inert', '');
  g.dataset.collapseGhost = '';
  hold(g, row);
  g.style.display = '';
  return g;
}

/**
 * Folds `row` away: `change` (the data change) runs at once with the row out of the layout; `done`
 * runs once the motion is over (the row may still be in the page then if the change was refused).
 */
export function collapseOut(row: HTMLElement, change: () => void, done: () => void = () => undefined): void {
  const parent = row.parentElement;
  if (!parent || prefersReducedMotion() || typeof row.animate !== 'function') {
    row.style.display = 'none';
    change();
    // The data change lands within a few frames; the row is only given back after it (a refused change).
    window.setTimeout(done, DUR.fast);
    return;
  }
  const movers = moversAfter(row);
  const before = tops(movers);
  const ghost = ghostOf(row);
  parent.insertBefore(ghost, row);
  row.style.display = 'none';
  change();
  const after = tops(movers);
  glide(
    movers,
    before.map((b, i) => b - after[i]!),
  );
  const a = ghost.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: `scale(${COLLAPSE.leaveScale})` },
    ],
    { duration: COLLAPSE.ms, easing: EASE_CSS.drawer, fill: 'forwards' },
  );
  const end = () => {
    ghost.remove();
    done();
  };
  a.onfinish = end;
  a.oncancel = end;
}

/** A row that came back (Undo) opens up again: it grows in its place, the rows below glide back down. */
export function expandIn(row: HTMLElement): void {
  if (typeof row.animate !== 'function') return;
  if (prefersReducedMotion()) {
    row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.fast, easing: EASE_CSS.out });
    return;
  }
  const next = row.nextElementSibling as HTMLElement | null;
  const gap = parseFloat(getComputedStyle(row.parentElement ?? row).rowGap) || 0;
  const room = next ? next.getBoundingClientRect().top - row.getBoundingClientRect().top : row.offsetHeight + gap;
  const movers = moversAfter(row);
  glide(
    movers,
    movers.map(() => -room),
  );
  row.animate(
    [
      { opacity: 0, transform: `scale(${COLLAPSE.leaveScale})` },
      { opacity: 1, transform: 'scale(1)' },
    ],
    { duration: COLLAPSE.ms, easing: EASE_CSS.drawer },
  );
}
