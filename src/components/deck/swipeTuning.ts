// The swipe deck's feel (PLAN 3.5a; split out of SwipeDeck.tsx in Q8, unchanged): thresholds,
// the hold timing, the tilt, the springs, and the resistance of a left drag with nothing to swap.

/** Share of the card's width past which a release decides (or a flick, FLICK px per ms). */
export const DECIDE_SHARE = 0.32;
export const FLICK = 0.55;
/** PLAN 3.5i, a `light` deck: a light flick decides, by its speed alone (hardly any distance). */
export const LIGHT_FLICK = 0.3;
export const LIGHT_TRAVEL = 10;
/** Movement before a press counts as a drag (and stops being a long press). */
export const SLOP = 8;
/** The hold shows itself after HOLD_SHOW_MS, and decides at LONG_PRESS_MS. */
export const HOLD_SHOW_MS = 140;
export const LONG_PRESS_MS = 620;
/** Degrees of tilt at one card width. */
export const TILT = 12;
export const SPRING = { type: 'spring' as const, stiffness: 520, damping: 34 };
export const FLY = { type: 'tween' as const, duration: 0.22, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] };

/** One finger on the top card. PLAN Q4: `axis` is locked once (gesture.ts lockAxis); `shown` is where the card is drawn along it; v and vy are px per ms. */
export type Drag = { src: 'pointer' | 'touch'; id: number; x: number; y: number; axis: 'x' | 'up' | 'page' | null; dx: number; dy: number; shown: number; lastX: number; lastY: number; lastT: number; v: number; vy: number };

/** How far a decided card flies: past the screen's edge by its own size and a margin. */
export const away = (size: number) => size * 1.35 + 80;

/** Round 3 (B3): a left drag with nothing to swap in gives way less and less (at most RESIST px). */
export const RESIST = 44;
export const resist = (dx: number) => -RESIST * (1 - Math.exp(dx / 120));

