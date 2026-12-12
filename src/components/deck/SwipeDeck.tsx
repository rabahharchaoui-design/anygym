import { eatNextClick } from './eatNextClick';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { animate } from 'motion/react';
import { tick } from '../../ui/haptics';
import { DUR, EASE_CSS } from '../../ui/motion';
import styles from './Deck.module.css';
import { FLY, HOLD_SHOW_MS, LONG_PRESS_MS, SPRING, away, resist, type Drag } from './swipeTuning';
import { deckRules, type DeckMode } from './deckMode';
import { lockAxis, released, startsInEdge } from './gesture';
import { clearCues, paint } from './deckPaint';
import { deckInput } from './deckInput';
import { useFitsScreen } from './useFitsScreen';
import type { DeckMoments } from './deckMoments';

export { LONG_PRESS_MS } from './swipeTuning';
export type { DeckMode } from './deckMode';

// The swipe deck (PLAN 3.5a, SPEC 20.3; shared since 3.5e: Quick workout's curate deck and the owner
// review queue): one card per item, our own card design. The card tilts with the finger, flies off
// past a threshold (or on a flick), and springs back below it. The cue is a glow growing on the side
// the card moves toward, with a chip (the card face draws both, DeckCues). The drag writes the card's
// transform directly, one write per frame, transform and opacity only (60 fps on WebKit); the spring
// back keeps the finger's velocity. With onNever, a hold of the card scales it to 0.97 and fills a
// ring, then onNever. Reduced motion: no tilt or fly, a fade. Right is 'keep', left is 'swap'. PLAN Q4,
// opt in (canRemove given, Quick's curate deck): up is 'remove', while the page around the deck does not
// scroll (there a vertical drag stays the page's); what a finger means is gesture.ts.

export type Decision = 'keep' | 'swap' | 'remove';

export type DeckProps<T extends { id: string }> = {
  items: readonly T[];
  index: number;
  /** Left swipe has something to do (else the card shakes and onNothingToSwap says why). */
  canSwap: boolean;
  reduced: boolean;
  onDecide: (d: Decision) => void;
  /** A decision's flight starts (the screen fades its buttons when the last card goes). */
  onFlyStart?: (d: Decision) => void;
  /** A long press: no hold ring without it. */
  onNever?: () => void;
  onNothingToSwap: () => void;
  /** Bumped by the buttons under the deck: the card flies as if swiped. */
  fling: { kind: Decision; n: number } | null;
  /** The card's face (the top one gets `action`, a button in its words). */
  renderCard: (item: T, at: { position: number; of: number; under: boolean }) => ReactNode;
  /** The top card's accessible name. */
  label: (item: T) => string;
  /** The hold ring's word ("Never show"). */
  holdWord?: string;
  /** PLAN 3.5i: a light flick decides (velocity, not distance), the card takes the full height, and (3.5v) the card underneath comes up as it is, no arrival fade. */
  light?: boolean;
  /**
   * 3.5f round 3 (B3): the card a left puts in, drawn under the top card while it is dragged left (the
   * next card shows under a right drag). Left out: the next card shows either way (Replace, where a
   * left is "Next"). With canSwap false a left drag meets resistance over "Nothing else to swap".
   */
  swapIn?: T | null;
  /** PLAN Q8: what a swipe means (deckMode.ts). 'curate' (default): keep, swap, hold, as always. 'builder': right adds, left skips, no hold, an edge dead zone. */
  mode?: DeckMode;
  /** PLAN Q3b: a class for the deck's outer box (Quick's curate deck: its minimum room, Curate.module.css roomy). */
  wrapClass?: string;
  /** PLAN Q4: an up swipe removes the card (left out: no up gesture). False: the card resists and onNothingToRemove says why. */
  canRemove?: boolean;
  onNothingToRemove?: () => void;
  /** PLAN Q4: a press starting at the screen's left edge is never a swipe (deckMode EDGE_DEAD_ZONE). */
  edge?: boolean;
  /** PLAN Q6, opt in (Quick's curate deck, handed in so the shared deck's download stays as it was): a decided card leaves a Keep or Swap stamp, a swapped card flips in. */
  moments?: DeckMoments;
  /** Dec 12: told whether an up swipe works right now (the screen's hint names only what works). */
  onUpChange?: (on: boolean) => void;
};

export function SwipeDeck<T extends { id: string }>({ items, index, canSwap: canSwapGiven, reduced, onDecide, onFlyStart, onNever: neverGiven, onNothingToSwap, fling, renderCard, label, holdWord, light, swapIn: swapInGiven, mode = 'curate', wrapClass, canRemove, onNothingToRemove, edge, moments, onUpChange }: DeckProps<T>) {
  // PLAN Q8: the mode decides what left and a hold may do; curate hands the screen's own values back.
  const rules = deckRules<T>(mode, { canSwap: canSwapGiven, ...(swapInGiven !== undefined ? { swapIn: swapInGiven } : {}), hold: !!neverGiven, ...(edge ? { edge } : {}) });
  const canSwap = rules.canLeft;
  const swapIn = rules.swapIn;
  const onNever = rules.hold ? neverGiven : undefined;
  const topRef = useRef<HTMLElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const press = useRef(0);
  const showHold = useRef(0);
  const busy = useRef(false);
  const swallow = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  const frame = useRef(0);
  const pending = useRef<{ x: number; y: number } | null>(null);
  const top = items[index];
  const next = items[index + 1];
  /** What shows under a left drag: the move a left puts in, the next card, or nothing to swap. */
  const leftUnder: T | null = !canSwap ? null : swapIn === undefined ? (next ?? null) : swapIn;
  const split = !canSwap || swapIn !== undefined;
  const unders = () => Array.from(deckRef.current?.querySelectorAll<HTMLElement>('[data-under]') ?? []);

  const width = () => topRef.current?.offsetWidth || 320;
  const height = () => topRef.current?.offsetHeight || 400;

  /** One write per frame: the card's position (x sideways or y up) and tilt, its cues, and the card under it. */
  const write = (x: number, y = 0) => {
    if (topRef.current) paint(topRef.current, deckRef.current, unders(), x, y, reduced);
  };
  const writeUp = (y: number) => write(0, y);
  const schedule = (x: number, y = 0) => {
    pending.current = { x, y };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (pending.current !== null) write(pending.current.x, pending.current.y);
      pending.current = null;
    });
  };

  // PLAN Q4: an up swipe is the deck's only while the page around it does not scroll (a scroll stays a scroll).
  const upGiven = canRemove !== undefined;
  const fits = useFitsScreen(deckRef, upGiven, !!top);
  const upOn = upGiven && fits;
  useEffect(() => onUpChange?.(upOn), [upOn]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearHold = () => {
    window.clearTimeout(press.current);
    window.clearTimeout(showHold.current);
    const el = topRef.current;
    if (el && el.dataset.holding !== undefined) {
      delete el.dataset.holding;
      el.style.transition = `transform ${DUR.fast}ms ${EASE_CSS.out}`;
      el.style.transform = '';
    }
  };

  // A new top card starts clean; one swapped in at the same place arrives from just behind.
  const shown = useRef<{ index: number; id: string } | null>(null);
  useLayoutEffect(() => {
    const el = topRef.current;
    if (el) {
      el.style.transition = '';
      el.style.transform = '';
      clearCues(el);
      el.style.opacity = '';
      delete el.dataset.holding;
      delete el.dataset.dragging;
      const was = shown.current;
      if (!light && top && was && was.index === index && was.id !== top.id) {
        if (moments) moments.flipIn(el, reduced);
        else el.animate(
          reduced
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: 'translate3d(0,14px,0) scale(0.92)' },
                { opacity: 1, transform: 'none' },
              ],
          { duration: reduced ? DUR.fast : DUR.settle, easing: reduced ? EASE_CSS.out : EASE_CSS.spring },
        );
      }
    }
    for (const under of unders()) under.style.transform = '';
    if (deckRef.current) deckRef.current.dataset.dir = '';
    shown.current = top ? { index, id: top.id } : null;
    busy.current = false;
  }, [top?.id, index, reduced, light, moments]);

  useEffect(
    () => () => {
      stop.current?.();
      cancelAnimationFrame(frame.current);
      window.clearTimeout(press.current);
      window.clearTimeout(showHold.current);
    },
    [],
  );

  /** Below the threshold the card springs back, keeping the finger's speed (`up`: along y). */
  const springBack = (from: number, v: number, up = false) => {
    stop.current?.();
    if (reduced) return write(0);
    const a = animate(from, 0, { ...SPRING, velocity: v * 1000, onUpdate: up ? writeUp : write });
    stop.current = () => a.stop();
  };

  /** Nothing else fits (or, up, the last move must stay): a small shake, none with reduced motion (the button says why). */
  const shake = (up = false) => {
    if (up) onNothingToRemove?.();
    else onNothingToSwap();
    const el = topRef.current;
    if (!el || reduced) return;
    stop.current?.();
    write(0);
    const at = (n: number) => ({ transform: up ? `translate3d(0,${n}px,0)` : `translate3d(${n}px,0,0)` });
    el.animate([at(0), at(-12), at(9), at(-5), at(0)], { duration: DUR.slow, easing: EASE_CSS.out });
  };

  const fly = (kind: Decision, from: number) => {
    busy.current = true;
    stop.current?.();
    tick();
    onFlyStart?.(kind);
    if (moments) moments.stamp(stampRef.current, kind, canSwap, reduced);
    const el = topRef.current;
    // The card underneath shows its words while this one leaves (Curate.module.css roomy), as in a drag.
    if (deckRef.current) deckRef.current.dataset.dir = kind;
    if (reduced || !el) {
      // Reduced motion: no movement, the card fades out (SPEC 23.3).
      const a = el?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.fast, easing: EASE_CSS.out, fill: 'forwards' });
      if (a) a.onfinish = () => onDecide(kind);
      else onDecide(kind);
      return;
    }
    const up = kind === 'remove';
    const to = up ? -away(height()) : (kind === 'keep' ? 1 : -1) * away(width());
    const a = animate(from, to, { ...FLY, onUpdate: up ? writeUp : write, onComplete: () => onDecide(kind) });
    stop.current = () => a.stop();
  };

  // Keep and Swap buttons: the same flight as a swipe. A tap while a card is still flying is
  // dropped, like every other one tap action (a double tap never decides two cards).
  const flung = useRef(fling?.n ?? 0);
  const canSwapRef = useRef(canSwap);
  canSwapRef.current = canSwap;
  const canRemoveRef = useRef(canRemove);
  canRemoveRef.current = canRemove;
  useEffect(() => {
    if (!fling || fling.n === flung.current) return;
    flung.current = fling.n;
    if (busy.current || drag.current || !topRef.current) return;
    if (fling.kind === 'swap' && !canSwapRef.current) return shake();
    if (fling.kind === 'remove' && canRemoveRef.current === false) return shake(true);
    fly(fling.kind, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fling]);

  // One gesture, two ways in (PLAN 3.5v, deckInput.ts): pointer events (mouse, pen) and touch events (a finger).
  const begin = (src: Drag['src'], id: number, x: number, y: number, target: Element) => {
    if (busy.current || drag.current) return;
    // PLAN Q8 and Q4: no swipe starts at the screen's left edge (the back gesture's) on a deck with a dead zone.
    if (startsInEdge(x, rules.deadZone)) return;
    // A new press: whatever the last drag or hold swallowed is over.
    swallow.current = false;
    if (target.closest('button')) return;
    stop.current?.();
    drag.current = { src, id, x, y, axis: null, dx: 0, dy: 0, shown: 0, lastX: x, lastY: y, lastT: performance.now(), v: 0, vy: 0 };
    clearHold();
    if (!onNever) return;
    // The hold shows itself: the card presses in and a ring fills (round 2, P9).
    showHold.current = window.setTimeout(() => {
      const el = topRef.current;
      if (!el || !drag.current || drag.current.axis) return;
      el.dataset.holding = '';
      if (!reduced) {
        el.style.transition = `transform ${DUR.fast}ms ${EASE_CSS.out}`;
        el.style.transform = 'scale(0.97)';
      }
    }, HOLD_SHOW_MS);
    press.current = window.setTimeout(() => {
      const d = drag.current;
      if (!d || d.axis) return;
      drag.current = null;
      swallow.current = true;
      clearHold();
      tick();
      eatNextClick();
      onNever?.();
    }, LONG_PRESS_MS);
  };

  const move = (d: Drag, x: number, y: number, capture?: () => void) => {
    const dx = x - d.x;
    const dy = y - d.y;
    if (!d.axis) {
      // PLAN Q4: locked once, so a diagonal drag picks one direction (gesture.ts).
      const axis = lockAxis(dx, dy, upOn);
      if (!axis) return;
      clearHold();
      d.axis = axis;
      if (axis === 'page') {
        drag.current = null;
        return;
      }
      swallow.current = true;
      // Captured only once it is a drag, so a plain tap still reaches the button on the card.
      capture?.();
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.v = 0.7 * ((x - d.lastX) / dt) + 0.3 * d.v;
    d.vy = 0.7 * ((y - d.lastY) / dt) + 0.3 * d.vy;
    d.lastX = x;
    d.lastY = y;
    d.lastT = now;
    d.dx = dx;
    d.dy = dy;
    if (d.axis === 'up') {
      // Only up: a finger coming back down past the start leaves the card where it began.
      d.shown = canRemove === false ? resist(Math.min(0, dy)) : Math.min(0, dy);
      return schedule(0, d.shown);
    }
    d.shown = dx < 0 && !canSwap ? resist(dx) : dx;
    schedule(d.shown);
  };

  const finish = (d: Drag, cancelled: boolean) => {
    clearHold();
    drag.current = null;
    if (d.axis !== 'x' && d.axis !== 'up') return;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    pending.current = null;
    const up = d.axis === 'up';
    write(up ? 0 : d.shown, up ? d.shown : 0);
    const action = released({ axis: d.axis, dx: d.dx, dy: d.dy, vx: d.v, vy: d.vy, width: width(), height: height(), ...(light ? { light } : {}) });
    if (cancelled || action === 'none') return springBack(d.shown, up ? d.vy : d.v, up);
    if (action === 'left' && !canSwap) {
      springBack(d.shown, 0);
      return onNothingToSwap();
    }
    if (action === 'up' && canRemove === false) {
      springBack(d.shown, 0, true);
      return onNothingToRemove?.();
    }
    fly(action === 'right' ? 'keep' : action === 'left' ? 'swap' : 'remove', up ? d.dy : d.dx);
  };

  const input = deckInput(drag, { begin, move, finish });

  if (!top) return null;
  return (
    <div className={`${styles.deckWrap} ${wrapClass ?? ''}`}>
      <div ref={deckRef} className={styles.deck} data-testid="deck" data-mode={mode === 'builder' ? mode : undefined} data-tall={light || undefined} data-split={split || undefined} data-up={upOn || undefined}>
        {next && (
          <article key={`${index + 1}:${next.id}`} className={styles.card} data-under="" data-for={split ? 'keep' : undefined} data-testid="deck-under-keep" aria-hidden="true">
            {renderCard(next, { position: index + 2, of: items.length, under: true })}
          </article>
        )}
        {split &&
          (leftUnder ? (
            <article key={`swap:${index}:${leftUnder.id}`} className={styles.card} data-under="" data-for="swap" data-testid="deck-under-swap" data-exercise={leftUnder.id} aria-hidden="true">
              {renderCard(leftUnder, { position: index + 1, of: items.length, under: true })}
            </article>
          ) : (
            <div className={styles.ghost} data-under="" data-for="swap" data-testid="deck-under-none" aria-hidden="true">
              Nothing else to swap
            </div>
          ))}
        {moments && <span ref={stampRef} className={moments.stampClass} data-testid="deck-stamp" aria-hidden="true" />}
        <article
          ref={topRef}
          key={`${index}:${top.id}`}
          className={styles.card}
          data-top=""
          data-reduced={reduced || undefined}
          data-testid="deck-card"
          data-exercise={top.id}
          aria-roledescription="card"
          aria-label={label(top)}
          style={{ ['--hold-ms' as string]: `${LONG_PRESS_MS - HOLD_SHOW_MS}ms` }}
          {...input}
          onContextMenu={(e) => e.preventDefault()}
          onClickCapture={(e) => {
            if (swallow.current) {
              e.stopPropagation();
              e.preventDefault();
              swallow.current = false;
            }
          }}
        >
          {renderCard(top, { position: index + 1, of: items.length, under: false })}
          {onNever && (
            <span className={styles.hold} aria-hidden="true">
              <svg viewBox="0 0 64 64" width="64" height="64">
                <circle className={styles.holdTrack} cx="32" cy="32" r="27" />
                <circle className={styles.holdFill} cx="32" cy="32" r="27" pathLength="100" />
              </svg>
              <span className={styles.holdWord}>{holdWord ?? 'Never show'}</span>
            </span>
          )}
        </article>
      </div>
    </div>
  );
}
