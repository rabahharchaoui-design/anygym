// Motion tokens (SPEC 10, 13.2, 23.3): the only place springs, durations and easings are defined.
// CSS mirrors these as custom properties in src/styles/tokens.css (--dur-*, --ease-*).
import type { Transition, Variants } from 'motion/react';

/** Durations in ms. UI motion stays between 150 and 300 ms; celebrations up to 900 ms. */
export const DUR = {
  /** Between items entering one after another (a tight list, a list). */
  staggerTight: 25,
  stagger: 40,
  /** A beat after the tap before a small drawing starts. */
  lag: 60,
  press: 80,
  /** A quick fade (a reduced motion crossfade's second half, a label swap). */
  quick: 120,
  /** PLAN POL1: content fading in over the skeleton it replaces (opacity only, 120 to 160 ms). */
  reveal: 140,
  /** PLAN Q6: every Quick moment under Reduce Motion: one plain opacity fade, no movement. */
  reduced: 150,
  /** PLAN MP1: one content block rising into place on a new screen (8 to 12 px, under the 350 ms budget). */
  enter: 200,
  /** Fades (M19e: 160 ms). */
  fast: 160,
  /** The tap spring's settle, and the set logging moment's ice check drawing in (M19e: 180 ms). */
  tap: 180,
  check: 180,
  /** the app behind a closing sheet coming forward */
  sheetBack: 200,
  /** Pushes and pops (M19e: 220 ms on EASE.push), and an odometer digit rolling (150 to 250 ms). */
  nav: 220,
  roll: 220,
  base: 240,
  /** A line following a 250 ms clock (the rest countdown line). */
  follow: 260,
  /** A card or hero settling into place (shared element morph, a deck card coming back). */
  settle: 280,
  slow: 300,
  /** A badge or icon popping in on the tap spring. */
  pop: 340,
  /** A cell nudging once to say why a tap could not act. */
  nudge: 420,
  /** Holding a card for its menu fills over this long (Quick deck). */
  hold: 480,
  /** A count up from zero (finish stats). */
  count: 520,
  /** A ring pulse after a record. */
  ring: 800,
  celebrate: 900,
  /** A slow breathing loop (searching for GPS, sending a report). */
  breathe: 1200,
  /** The skeleton's shimmer sweep. */
  shimmer: 1300,
  /** A short why over a row, gone after this. */
  why: 1600,
  /** The live run's position pulse. */
  pulse: 2000,
} as const;

/** Easings as cubic bezier points (strong ease out, iOS drawer). */
export const EASE = {
  out: [0.23, 1, 0.32, 1],
  drawer: [0.32, 0.72, 0, 1],
  inOut: [0.77, 0, 0.175, 1],
  /** M19e: pushes, pops and the tab crossfade, flat and quick with no bounce. */
  push: [0.2, 0, 0, 1],
  /** A count up landing softly (finish stats). */
  count: [0.16, 1, 0.3, 1],
  /** A small overshoot for things that pop in (never navigation). */
  spring: [0.34, 1.36, 0.64, 1],
  /** Falling under weight (the finish stamp's drop). */
  drop: [0.5, 0, 0.9, 0.5],
} as const;

/**
 * PLAN Q6: the Quick moments' spring (the doc allows springs only there): a little overshoot, then
 * settled. lib/quickMotion.ts samples it into CSS linear() (QUICK_EASE) inside Quick's own lazy file,
 * so the first download does not carry the curve. The title growing into the deck, the map filling, the Keep or Swap stamp, a swapped card
 * flipping in and the deck collapsing on Start all run on it (lib/quickMotion.ts QUICK), never navigation.
 */
export const QUICK_SPRING = { stiffness: 400, damping: 27 } as const;

/** The tap spring and the old page spring, sampled into CSS linear() (tokens.css mirrors them). */
export const EASE_LINEAR = {
  navSpring:
    'linear(0, 0.0476 5%, 0.1528 10%, 0.2782 15%, 0.403 20%, 0.5171 25%, 0.616 30%, 0.6989 35%, 0.7668 40%, 0.8213 45%, 0.8646 50%, 0.8985 55%, 0.9248 60%, 0.9451 65%, 0.9607 70%, 0.9725 75%, 0.9815 80%, 0.9882 85%, 0.9933 90%, 0.9971 95%, 1 100%)',
  tapSpring: 'linear(0, 0.2 8%, 0.52 18%, 0.8 30%, 0.96 42%, 1.03 54%, 1.04 64%, 1.02 78%, 1 100%)',
} as const;


/**
 * PLAN MP1 (the owner's request of Dec 15): its numbers, named once. Taps answer in about 120 ms; screen
 * changes run 220 to 320 ms and are done inside 350 ms from the tap; a new screen's blocks stagger in
 * 40 ms apart (30 to 50), rising 10 px (8 to 12) as they fade, and the whole entrance is over before
 * 400 ms however long the list. Presses scale to 0.97 (tokens.css --press-scale) on the first frame.
 */
export const MOTION = {
  tapMs: DUR.quick,
  screenMs: DUR.nav,
  screenMaxMs: 320,
  screenBudgetMs: 350,
  pressScale: 0.97,
} as const;

/** PLAN MP1: the staggered entrance (ui/entrance.ts). Last block starts at maxSteps * stepMs. */
export const ENTRANCE = { stepMs: DUR.stagger, itemMs: DUR.enter, risePx: 10, maxSteps: 3, maxItems: 8, capMs: 400 } as const;

/**
 * PLAN POL1: a deleted row folds away (it fades and shrinks to leaveScale where it was) while the rows
 * below glide up into the gap by transform (FLIP, ui/collapse.ts), then the layout simply is; Undo is
 * the exact reverse. Transform and opacity only, on the drawer curve.
 */
export const COLLAPSE = { ms: DUR.nav, leaveScale: 0.96 } as const;

/** PLAN POL1: COLLAPSE as a Motion tween (Quick's review list, whose rows are Motion's). */
export const COLLAPSE_TWEEN: Transition = { type: 'tween', duration: COLLAPSE.ms / 1000, ease: [...EASE.drawer] };

/** PLAN POL1: a Quick review card picked up by its handle grows this much; its deeper shadow fades in. */
export const LIFT = { scale: 1.03 } as const;

/**
 * PLAN POL2 (the owner's request of Dec 18, pass 2): a toggle's moving knob or line stretches along
 * its travel (to `stretch` wide, `squeeze` tall, so it never looks fat) and settles round. Transform
 * only (ui/squash.ts); the value itself changes at the tap as before.
 */
export const SQUASH = { stretch: 1.15, squeeze: 0.9, peakAt: 0.4, ms: DUR.base } as const;

/**
 * PLAN POL2: an action button gives its label way to an inline bar only once the work has run this
 * long (fast saves never flicker). The bar fades in over --dur-quick and sweeps over --dur-shimmer
 * (ui/BusyLabel.module.css).
 */
export const BUSY = { delayMs: DUR.reduced } as const;

/** PLAN POL2: a popover or menu grows from its trigger (scale and opacity); a sheet rises with a hint of it. */
export const ORIGIN = { popScale: 0.86, sheetScale: 0.96, freshMs: 800 } as const;

/** M19e: the tab crossfade (no horizontal slide): the arriving screen rises this far while it fades in. */
export const TAB = { durationMs: DUR.fast, risePx: 12 } as const;

/** M19e: a plate slides on, then settles 2 px back (a flat stop, no spring overshoot). */
export const PLATE = { slideMs: DUR.nav, settlePx: 2, settleMs: DUR.press } as const;

/** The plate diagram's camera zoom: settles in about 250 ms, barely any bounce (PLAN 2.0d). */
export const PLATE_ZOOM: Transition = { type: 'spring', visualDuration: 0.25, bounce: 0.08 };

/** A plate sliding off: fast and clean, outward. */
export const PLATE_OFF: Transition = { type: 'tween', duration: DUR.tap / 1000, ease: [...EASE.out] };

/**
 * M19e plate loader: a plate slides on over PLATE.slideMs on the push curve, stopping PLATE.settlePx
 * short, then settles the last 2 px into place (no spring overshoot). Use with keyframes
 * x: [start, place + settle outward, place].
 */
export const PLATE_ON: Transition = {
  type: 'tween',
  duration: (PLATE.slideMs + PLATE.settleMs) / 1000,
  times: [0, PLATE.slideMs / (PLATE.slideMs + PLATE.settleMs), 1],
  ease: [[...EASE.push], [...EASE.out]],
};

/** M19e: pushes and pops as a tween (220 ms, EASE.push): the Motion fallback of the View Transition. */
export const PUSH: Transition = { type: 'tween', duration: DUR.nav / 1000, ease: [...EASE.push] };

/** M19e: a fade out (an exit), 160 ms. */
export const FADE_OUT: Transition = { type: 'tween', duration: DUR.fast / 1000, ease: [...EASE.out] };

/** Default spring: stiffness ~400, damping ~30 (SPEC 10). Plates, pills, rows. */
export const SPRING: Transition = { type: 'spring', stiffness: 400, damping: 30 };

/**
 * PLAN 2.2e: the three named springs every component uses.
 * tap: small things answering a press (a toggle's pill, a choice ring filling, the PR badge),
 * settled in about 180 ms with a hint of overshoot.
 */
export const TAP_SPRING: Transition = { type: 'spring', stiffness: 520, damping: 32 };

/** Snappy: the tap spring under its older name (icon bounce, chips). */
export const SNAPPY: Transition = TAP_SPRING;

/** Gentle: larger surfaces settling (cards cascading in). */
export const GENTLE: Transition = { type: 'spring', stiffness: 260, damping: 28 };

/** A light or a card gliding to a new place on the same screen: no overshoot, at rest inside about 380 ms (PLAN 3.5w). */
export const GLIDE: Transition = { type: 'spring', visualDuration: 0.3, bounce: 0 };

/** Sheets: settle visually in about 240 ms (inside the 180 to 280 ms band). */
export const SHEET_SPRING: Transition = { type: 'spring', visualDuration: 0.24, bounce: 0.12 };

/**
 * Screen push and pop (PLAN 2.2d round 3): stiffness 980, critically damped (no overshoot past the
 * screen edge), settled in about 220 ms. CSS mirrors it as --ease-nav-spring and --dur-nav.
 */
export const PAGE_SPRING: Transition = { type: 'spring', stiffness: 980, damping: 2 * Math.sqrt(980), restDelta: 0.5 };

/** The page spring under its 2.2d name. */
export const NAV_SPRING: Transition = PAGE_SPRING;

/** The three named springs (PLAN 2.2e). */
export const SPRINGS = { tap: TAP_SPRING, sheet: SHEET_SPRING, page: PAGE_SPRING } as const;

/**
 * The one page transition (PLAN 2.2e, SPEC 23.1). Push: the new page slides in from the right over
 * the old one, which moves 30% left, shrinks slightly and dims; back (pop) is the exact reverse.
 * 220 ms on the page spring (inside 180 to 280 ms). Reduced motion: no movement, only a short
 * crossfade (SPEC 13.2: crossfades instead of movement; transitions.css and pageVariantsReduced). The View Transitions CSS mirrors these numbers in tokens.css
 * (--dur-nav, --page-shift, --page-scale, --page-dim); the Motion fallback uses pageVariants.
 */
export const PAGE = { durationMs: 220, shift: '-30%', scale: 0.96, dim: 0.6 } as const;

const under = `translateX(${PAGE.shift}) scale(${PAGE.scale})`;

/**
 * Motion variants for a page layer without View Transitions (older iOS). custom: 1 push, -1 pop,
 * 0 no movement (an edge swipe or a sheet already covered the change). Full transform strings run
 * on the compositor (WAAPI), so a busy main thread never drops frames.
 */
export const pageVariants: Variants = {
  enter: (dir: number) =>
    dir === 0 ? { transform: 'translateX(0%) scale(1)', opacity: 1 } : dir > 0 ? { transform: 'translateX(100%) scale(1)', opacity: 1, zIndex: 2 } : { transform: under, opacity: PAGE.dim, zIndex: 1 },
  center: { transform: 'translateX(0%) scale(1)', opacity: 1 },
  exit: (dir: number) =>
    dir === 0 ? { opacity: 0, transition: { duration: 0 } } : dir > 0 ? { transform: under, opacity: PAGE.dim, zIndex: 1 } : { transform: 'translateX(100%) scale(1)', opacity: 1, zIndex: 2 },
};

/** Reduced motion: no movement (SPEC 13.2), a clean crossfade: out in 80 ms, then in over 120 ms. */
export const pageVariantsReduced: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { type: 'tween', duration: DUR.quick / 1000, delay: DUR.press / 1000, ease: [...EASE.out] } },
  exit: { opacity: 0, transition: { type: 'tween', duration: DUR.press / 1000, ease: [...EASE.out] } },
};

/** Reduced motion: a short crossfade instead of movement (160 ms, the fade). */
export const FADE: Transition = { type: 'tween', duration: DUR.fast / 1000, ease: [...EASE.out] };

/** No animation at all (reduced motion on things that only move). */
export const INSTANT: Transition = { duration: 0 };

/** Picks the reduced motion variant when asked. */
export const motionFor = (reduce: boolean | null, full: Transition): Transition => (reduce ? FADE : full);

/** Stagger between items entering together (30 to 80 ms). */
export const STAGGER = 0.06;

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * PLAN M18b: the finish celebration, about 2.5 s in all (docs/finish-celebration.md, Sequence).
 * Every time is ms from the screen landing; a tap anywhere jumps to the end state. Transforms and
 * opacity only (WAAPI, compositor). Reduced motion: one FADE, numbers at once, no confetti or springs.
 */
export const FINISH = {
  /** 1. Flat confetti from the headline: about 40 pieces, one burst, settled off screen. */
  confettiMs: 1200,
  confettiCount: 40,
  /** Ms between the eight confetti groups leaving. */
  confettiStagger: 12,
  /** 2. The workout name, then "Nice work.", then the stats one after another. */
  kickerAt: 0,
  heroAt: 60,
  heroMs: 420,
  statsAt: 260,
  statStagger: 120,
  statMs: 360,
  vsLastAt: 900,
  /** 3. The weekly ring fills after the confetti, 600 ms ease out. */
  ringAt: 1200,
  ringMs: 600,
  /** 4, 5. PR rows, then the streak. */
  prsAt: 1300,
  prStagger: 80,
  streakAt: 1650,
  /** 6. Badges: 0.6 to 1.08 to 1.0 in about 450 ms, 250 ms apart, one ice ring pulse each. */
  badgesAt: 1750,
  badgeMs: 450,
  badgeStagger: 250,
  pulseMs: 600,
  /** 8. The city stamp: a thunk rotating in at -8 degrees. */
  stampAt: 2100,
  stampMs: 320,
  stampTurn: -8,
  /** Everything else (the exercise list, the Done bar) rises once the sequence is done. */
  restAt: 2300,
  /** The whole sequence: after this the screen is in its end state. */
  totalMs: 2500,
  /** The badge waits this long for its picture to decode, then shows its name in type. */
  artWaitMs: 1500,
  /** The light haptic of one badge (navigator.vibrate). */
  hapticMs: 12,
} as const;

/** CSS cubic beziers for WAAPI: the strong ease out, and the badge's overshoot (to 1.08, back to 1). */
const bezier = (p: readonly number[]) => `cubic-bezier(${p.join(', ')})`;
export const EASE_CSS = {
  out: bezier(EASE.out),
  inOut: bezier(EASE.inOut),
  drawer: bezier(EASE.drawer),
  push: bezier(EASE.push),
  spring: bezier(EASE.spring),
  drop: bezier(EASE.drop),
} as const;

/**
 * M19e: every motion custom property in src/styles/tokens.css, from the numbers above. A unit test
 * (src/ui/__tests__/motion-m19e.test.ts) pins that tokens.css says exactly this, so CSS and TS are one system.
 */
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
export const MOTION_CSS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(DUR).map(([k, v]) => [`--dur-${kebab(k)}`, `${v}ms`])),
  '--ease-out': bezier(EASE.out),
  '--ease-drawer': bezier(EASE.drawer),
  '--ease-in-out': bezier(EASE.inOut),
  '--ease-push': bezier(EASE.push),
  '--ease-count': bezier(EASE.count),
  '--ease-spring': bezier(EASE.spring),
  '--ease-nav-spring': EASE_LINEAR.navSpring,
  '--ease-tap-spring': EASE_LINEAR.tapSpring,
  '--tab-rise': `${TAB.risePx}px`,
  '--plate-settle': `${PLATE.settlePx}px`,
};
