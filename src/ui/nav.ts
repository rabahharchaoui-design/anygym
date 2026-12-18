// iOS style navigation (SPEC 13.2, 23.1). Every screen change goes through `go`, which picks how
// it moves: push (new screen in from the right, the old one 30% left and dimmed), pop (the
// reverse), tab (the new screen's content fades in with a small rise, never a slide), expand (a card
// grows into the next screen) or none. The View Transitions API animates snapshots, so the old
// screen is never kept in the DOM; the CSS for each kind lives in src/styles/transitions.css
// (crossfades for reduced motion). A tab switch is never a view transition (PLAN 3.5w): a page
// snapshot would catch the tab bar, so only the arriving screen moves and the bar stays live.
import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { sheetHistory } from './sheetHistory';
import { DUR, EASE_CSS, TAB, prefersReducedMotion } from './motion';

export type NavKind = 'push' | 'pop' | 'tab' | 'expand' | 'fade' | 'down' | 'none';

/** Tab roots are depth 0; screens pushed on top of them are deeper. */
export function depthOf(path: string): number {
  const p = path.replace(/\/+$/, '') || '/';
  if (p === '/' || p === '/run' || p === '/history' || p === '/plans' || p === '/settings') return 0;
  const workout = /^\/workout\/[^/]+(\/(.+))?$/.exec(p);
  if (workout) return workout[2] && workout[2] !== 'done' ? 2 : 1;
  // PLAN 3.9, M14: Settings is the You tab's root; one level deeper per segment (Gyms, a gym, its equipment).
  if (p.startsWith('/settings/')) return p.split('/').length - 2;
  // A plan opened from a place (PLAN 3.1) sits on top of that place's list.
  if (/^\/plans\/place\/[^/]+\/[^/]+$/.test(p)) return 2;
  return 1;
}

/** How moving from one path to another should look when the caller does not say. */
export function kindBetween(from: string, to: string): NavKind {
  if (from === to) return 'none';
  const a = depthOf(from);
  const b = depthOf(to);
  if (a === 0 && b === 0) return 'tab';
  if (b > a) return 'push';
  if (b < a) return 'pop';
  return 'fade';
}

export const supportsViewTransitions = (): boolean =>
  typeof document !== 'undefined' && typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === 'function';

type VT = {
  finished: Promise<void>;
  ready?: Promise<void>;
  updateCallbackDone?: Promise<void>;
};

/**
 * Runs a DOM changing update inside a view transition of the given kind (or plainly when
 * unsupported). `async: true` for history steps (go(-1)): the new screen arrives after popstate.
 */
/**
 * PLAN 2.2e round 3 (critic B2): a screen that needs a read before it can be drawn whole (Finish)
 * holds the arriving snapshot until it is ready, so the page slides in complete, never empty and
 * then filled. Call during the arriving screen's first commit (a layout effect); call the returned
 * release once drawn. A hold never blocks longer than HOLD_MAX_MS.
 */
const holds = new Set<Promise<void>>();
const HOLD_MAX_MS = 350;
export function holdTransition(): () => void {
  let release!: () => void;
  const p = new Promise<void>((r) => (release = r));
  holds.add(p);
  return () => {
    holds.delete(p);
    release();
  };
}
const held = (): Promise<unknown> => (holds.size ? Promise.race([Promise.all([...holds]), new Promise((r) => setTimeout(r, HOLD_MAX_MS))]) : Promise.resolve());

/** True while a view transition runs (an arriving screen draws itself whole, without its own cascade). */
export const transitionRunning = (): boolean => typeof document !== 'undefined' && !!document.documentElement.dataset.nav;

/** The view transition now running, if any (afterLanding waits for it). */
let landing: Promise<unknown> | null = null;

/**
 * PLAN 3.5w: runs `fn` once the screen change now running has landed (at once when none is), so
 * work the arriving screen does not need for its first frame (rows below the fold, a draft save)
 * never lands inside the slide. Returns a cancel.
 */
export function afterLanding(fn: () => void): () => void {
  if (!landing) {
    fn();
    return () => undefined;
  }
  let live = true;
  void landing.then(() => setTimeout(() => live && fn(), 0));
  return () => {
    live = false;
  };
}

/** PLAN 3.5w: a tab switch is on its way; the arriving screen plays the rise (AppShell asks once). */
let tabArriving = false;

/** PLAN MP1: a push, expand or fade is on its way; the arriving screen plays its entrance (once). */
let entering = false;
export function takeEntering(): boolean {
  const e = entering;
  entering = false;
  return e;
}

/**
 * M19e: tabs crossfade. The arriving tab's content fades in and rises 12 px over 160 ms on the push
 * curve (motion.ts TAB), never a horizontal slide, on the compositor and with nothing left on the
 * element afterwards. Reduced motion (read live): the same short fade, no movement. Called by
 * the screen's layer in a layout effect; does nothing unless a tab switch brought it.
 */
export function playTabArrival(layer: HTMLElement | null): void {
  if (!tabArriving) return;
  tabArriving = false;
  if (!layer || typeof layer.animate !== 'function') return;
  const reduce = prefersReducedMotion();
  layer.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateY(${TAB.risePx}px)` }, { opacity: 1, transform: 'translateY(0)' }], {
    duration: TAB.durationMs,
    easing: EASE_CSS.push,
  });
}

/**
 * PLAN 3.5w, expand without a snapshot (Quick workout: an idea card into its deck and back): the
 * arriving screen fades in over 240 ms while `card`, already in its place on it, grows from the
 * box `from` of the card it came from. Transforms and opacity only, on the live elements, so the
 * screen takes touches at once and nothing is left on it afterwards. Reduced motion: only the fade.
 */
export function playExpand(screen: HTMLElement | null, card: HTMLElement | null, from: DOMRect | null): void {
  if (!screen || typeof screen.animate !== 'function') return;
  const reduce = prefersReducedMotion();
  // PLAN Q6 / MP1: under Reduce Motion every Quick moment is the one DUR.reduced fade.
  screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? DUR.reduced : DUR.base, easing: EASE_CSS.out });
  if (reduce || !card || !from) return;
  const to = card.getBoundingClientRect();
  if (!to.width || !to.height) return;
  // PLAN MP1: transform only (never the separate translate and scale properties), added on top of
  // the card's own transform, so a drag that starts mid grow still moves the card under the finger.
  // About the card's own transform origin (never changed here: an added origin would sum).
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  const [ox = 0, oy = 0] = getComputedStyle(card).transformOrigin.split(' ').map(parseFloat);
  const dx = from.left - to.left - ox * (1 - sx);
  const dy = from.top - to.top - oy * (1 - sy);
  card.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: 'translate(0px, 0px) scale(1, 1)' }],
    { duration: DUR.base, easing: EASE_CSS.drawer, composite: 'add' },
  );
}

export function withTransition(kind: NavKind, update: () => void, async = false, flat = false): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void | Promise<void>) => VT;
  };
  tabArriving = kind === 'tab';
  entering = kind === 'push' || kind === 'expand' || kind === 'fade';
  if (tabArriving) {
    delete document.documentElement.dataset.navFallback;
    update();
    return;
  }
  if (kind === 'none' || !supportsViewTransitions()) {
    if (kind === 'none') delete document.documentElement.dataset.navFallback;
    else document.documentElement.dataset.navFallback = kind;
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.nav = kind;
  // flat: one plain page snapshot, no shared elements (the hero and the workout header slide out
  // with their page instead of being cut out of it, critic B2).
  if (flat) root.dataset.navFlat = '';
  else delete root.dataset.navFlat;
  // The new screen is captured a moment after React commits, once its mount effects have run:
  // capturing straight away let a screen's first effects end the transition on the spot.
  const t = doc.startViewTransition!(() => (async ? afterPopstate(update) : settle(() => flushSync(update))));
  // A newer transition (a fast second tap) skips this one: that is fine, never an unhandled error.
  t.ready?.catch(() => undefined);
  t.updateCallbackDone?.catch(() => undefined);
  const done = t.finished.catch(() => undefined);
  landing = done;
  done
    .finally(() => {
      if (landing === done) landing = null;
      if (root.dataset.nav === kind) delete root.dataset.nav;
      if (flat) delete root.dataset.navFlat;
    });
}

function settle(update: () => void): Promise<void> {
  update();
  return new Promise<void>((resolve) => setTimeout(resolve, SETTLE_MS)).then(() => held()).then(() => undefined);
}

/** How long a new screen gets to run its mount effects before it is captured (round 3: 8 ms, was 24). */
const SETTLE_MS = 8;

/** Steps through history, then resolves once React has had time to draw the screen it landed on. */
function afterPopstate(update: () => void): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener('popstate', onPop);
      // Rendering is paused while a view transition waits for its update, so no rAF here: give
      // React a moment to draw the screen it landed on.
      setTimeout(resolve, SETTLE_MS + 8);
    };
    const onPop = () => finish();
    window.addEventListener('popstate', onPop);
    setTimeout(finish, 300);
    update();
  });
}

/**
 * PLAN 4.4a (golden journey 2 on CI): when the last go() was asked for, so the screen it brings ignores
 * the rest of a double tap for TAP_GUARD_MS from the tap itself, however late it arrives (ArrivalGuard).
 */
let lastGoAt = -Infinity;
export const lastNavRequestAt = (): number => lastGoAt;

/** PLAN POL1: how the last screen change was asked for, and from which path (ui/ScrollSpot restores on Back and tabs). */
let lastMove: { kind: NavKind; from: string } | null = null;
export const lastNavMove = (): { kind: NavKind; from: string } | null => lastMove;

/**
 * PLAN 4.4a: a history step (go(-1)) still on its way. A second one asked for before the screen it
 * lands on is drawn (a double tap, or the "Nice" chip's own return as Back is tapped) is the same
 * intent, never a second step: two steps back from an exercise passed the workout list to Today.
 */
let stepPending = false;
type StepWindow = Pick<Window, 'addEventListener' | 'removeEventListener'> & { setTimeout: (fn: () => void, ms: number) => unknown };
export function beginStep(win: StepWindow = window): boolean {
  if (stepPending) return false;
  stepPending = true;
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    win.removeEventListener('popstate', clear);
    // After the app's own popstate work: the screen it landed on has rendered by then.
    win.setTimeout(() => (stepPending = false), 0);
  };
  win.addEventListener('popstate', clear);
  win.setTimeout(clear, STEP_MAX_MS);
  return true;
}
/** Longest a history step counts as on its way (a popstate that never comes, e.g. at the first entry). */
const STEP_MAX_MS = 600;

/** navigate with the right transition: go('/plans/x') pushes, go(-1) or go('/plans', { kind: 'pop' }) goes back. */
export function useNav() {
  const navigate = useNavigate();
  return useCallback(
    (to: To | number, opts: NavigateOptions & { kind?: NavKind; flat?: boolean } = {}) => {
      if (typeof to === 'number' && !beginStep()) return;
      lastGoAt = performance.now();
      const { kind: asked, flat, ...rest } = opts;
      const from = window.location.hash.replace(/^#/, '') || '/';
      const target = typeof to === 'number' ? null : typeof to === 'string' ? to : (to.pathname ?? from);
      const kind = asked ?? (typeof to === 'number' ? (to < 0 ? 'pop' : 'push') : kindBetween(from.split('?')[0]!, target!.split('?')[0]!));
      lastMove = { kind, from: from.split('?')[0]! };
      // After a sheet closed by hand has used up its history entry, never racing it.
      // Dec 18: from the moment it is asked until it is applied, a sheet closing meanwhile never steps back over it.
      sheetHistory().whenSettled(() => {
        const applied = sheetHistory().navigating();
        withTransition(
          kind,
          () => {
            try {
              if (typeof to === 'number') navigate(to);
              else navigate(to, rest);
            } finally {
              applied();
            }
          },
          typeof to === 'number',
          flat,
        );
      });
    },
    [navigate],
  );
}
