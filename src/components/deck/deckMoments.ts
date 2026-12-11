// PLAN Q6, Quick's curate deck only (SwipeDeck `moments`): the Keep or Swap stamp a decided card
// leaves, and a swapped card flipping in. Transform and opacity only, on WAAPI; nothing waits for
// them (the next card takes a swipe at once). Imported only by Quick's Deck (lazy), which hands
// QUICK_MOMENTS to the shared SwipeDeck: the intake deck's download never carries it. Reduce Motion: a DUR.reduced opacity fade, no movement.
import { EASE_CSS } from '../../ui/motion';
import { QUICK, QUICK_EASE, stampFor, type DeckDecision } from '../../lib/quickMotion';
import styles from './DeckMoments.module.css';

/** The stamp over the deck says what happened (stampFor): "Keep", "Swap", or nothing at all. */
export function playStamp(el: HTMLElement | null, decision: DeckDecision, canSwap: boolean, reduce: boolean): void {
  const word = stampFor(decision, canSwap);
  if (!el || !word || typeof el.animate !== 'function') return;
  for (const a of el.getAnimations()) a.cancel();
  el.textContent = word;
  el.dataset.word = word;
  if (reduce) {
    el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out });
    return;
  }
  const turn = decision === 'keep' ? -8 : 8;
  // The press lands on the spring; the ink shows for most of it, then lifts (plain timing).
  el.animate([{ transform: `rotate(${turn}deg) scale(${QUICK.stampScale})` }, { transform: `rotate(${turn}deg) scale(1)` }], { duration: QUICK.stampMs, easing: QUICK_EASE });
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: QUICK.stampMs });
}

/** A swapped card flips in where the old one was (a quarter turn about its upright axis, springy). */
export function playFlipIn(el: HTMLElement, reduce: boolean): void {
  if (typeof el.animate !== 'function') return;
  if (reduce) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: QUICK.reducedMs, easing: EASE_CSS.out });
  else
    el.animate(
      [
        { opacity: 0, transform: `perspective(${QUICK.flipDepth}px) rotateY(${QUICK.flipTurn}deg)` },
        { opacity: 1, transform: `perspective(${QUICK.flipDepth}px) rotateY(0deg)` },
      ],
      { duration: QUICK.flipMs, easing: QUICK_EASE },
    );
}

/** What SwipeDeck's `moments` takes: the stamp's look and the two moments. */
export type DeckMoments = { stampClass: string; stamp: typeof playStamp; flipIn: typeof playFlipIn };
export const QUICK_MOMENTS: DeckMoments = { stampClass: styles.stamp ?? '', stamp: playStamp, flipIn: playFlipIn };
