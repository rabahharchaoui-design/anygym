// One frame of a drag on the deck (split out of SwipeDeck.tsx in PLAN Q4, unchanged for sideways): the top
// card's position and tilt, its cues, which side the deck shows under it, and the card under it coming
// up. Transform, opacity and custom properties only. PLAN Q4: an up drag (remove) moves the card up,
// with no tilt, and fades in its own cue; the next card comes up under it as under a right drag.
import { DECIDE_SHARE, TILT } from './swipeTuning';

const CUES = ['--keep', '--swap', '--keep-chip', '--swap-chip', '--remove', '--remove-chip'];

/** A card at rest: no cue left from the last drag. */
export function clearCues(el: HTMLElement) {
  for (const v of CUES) el.style.removeProperty(v);
}

const share = (n: number) => Math.max(-1, Math.min(1, n));
/** The chip is fully there by about 40 px; the glow keeps growing to the threshold. */
const chip = (n: number) => String(Math.min(1, Math.max(0, n) / 40));

/** The card drawn `x` px sideways or `y` px up (one of them is 0), on a deck whose under cards are `unders`. */
export function paint(el: HTMLElement, deck: HTMLElement | null, unders: readonly HTMLElement[], x: number, y: number, reduced: boolean) {
  const w = el.offsetWidth || 320;
  const h = el.offsetHeight || 400;
  const p = share(x / (w * DECIDE_SHARE));
  const q = Math.max(0, share(-y / (h * DECIDE_SHARE)));
  el.style.transition = 'none';
  el.style.transform = y ? `translate3d(0,${y}px,0)` : reduced ? `translate3d(${x}px,0,0)` : `translate3d(${x}px,0,0) rotate(${(x / w) * TILT}deg)`;
  el.style.setProperty('--keep', String(Math.max(0, p)));
  el.style.setProperty('--swap', String(Math.max(0, -p)));
  el.style.setProperty('--keep-chip', chip(x));
  el.style.setProperty('--swap-chip', chip(-x));
  el.style.setProperty('--remove', String(q));
  el.style.setProperty('--remove-chip', chip(-y));
  if (Math.abs(x) > 2 || Math.abs(y) > 2) el.dataset.dragging = '';
  else delete el.dataset.dragging;
  if (deck) {
    const dir = y < -2 ? 'remove' : x < -2 ? 'swap' : x > 2 ? 'keep' : '';
    if (deck.dataset.dir !== dir) deck.dataset.dir = dir;
  }
  const m = Math.min(1, Math.max(Math.abs(p), q));
  if (!reduced) for (const under of unders) under.style.transform = `translate3d(0,${10 - 10 * m}px,0) scale(${0.94 + 0.06 * m})`;
}
