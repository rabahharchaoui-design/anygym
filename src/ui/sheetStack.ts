import { guardTap } from './swallowTap';

// Open sheets, bottom to top (SPEC 13.3 accessibility). Only the top sheet is live: everything
// else on the page (the app, lower sheets, toasts) is inert, so taps, Tab and screen readers stay
// inside it, and Escape closes only it.

const stack: HTMLElement[] = [];
/** Elements this module made inert, so it never touches inert set by anyone else. */
const ours = new Set<Element>();

function sync(): void {
  const top = stack[stack.length - 1];
  // iOS card stack (SPEC 23.1): the app behind scales back while any sheet is open, and every
  // sheet under the top one steps back too (styles in Sheet.module.css).
  const html = document.documentElement;
  if (stack.length) html.dataset.sheets = String(stack.length);
  else delete html.dataset.sheets;
  stack.forEach((root, i) => {
    if (i < stack.length - 1) root.dataset.under = 'true';
    else delete root.dataset.under;
  });
  const want = new Set<Element>();
  if (top) {
    for (const el of Array.from(document.body.children)) {
      // data-keep-live: the landscape guard must stay tappable and readable above any sheet (PLAN 2.0f).
      if (el !== top && !el.contains(top) && !(el instanceof HTMLScriptElement) && !el.hasAttribute('data-keep-live')) want.add(el);
    }
  }
  for (const el of ours) {
    if (!want.has(el)) {
      el.removeAttribute('inert');
      ours.delete(el);
    }
  }
  for (const el of want) {
    if (!ours.has(el) && !el.hasAttribute('inert')) {
      el.setAttribute('inert', '');
      ours.add(el);
    }
  }
}

/** Told each time a sheet opens. */
const openers = new Set<() => void>();

/** Calls `fn` whenever a sheet or dialog opens. Returns the function that stops it. */
export function onSheetOpen(fn: () => void): () => void {
  openers.add(fn);
  return () => void openers.delete(fn);
}

export const anySheetOpen = (): boolean => stack.length > 0;

/** Registers an open sheet's root (a direct child of body). Returns the function that unregisters it. */
export function pushSheet(root: HTMLElement): () => void {
  stack.push(root);
  sync();
  openers.forEach((fn) => fn());
  return () => {
    const i = stack.lastIndexOf(root);
    if (i >= 0) stack.splice(i, 1);
    noteClose(root);
    sync();
  };
}

export function isTopSheet(root: HTMLElement): boolean {
  return stack[stack.length - 1] === root;
}

/** Keyboard reachable controls inside `root`, in tab order. */
export function focusables(root: HTMLElement): HTMLElement[] {
  const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(root.querySelectorAll<HTMLElement>(sel)).filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0);
}

// ---------------------------------------------------------------- the tap that closes a sheet
// PLAN M17c (SPEC 13.3): a double tap on a sheet's Done (or anything that closes a sheet or dialog)
// closes it with the first tap; the second must never fall through onto what lies under it once the
// sheet is gone (the pinned Log set, a set line's square or cells). When a sheet closes under a tap
// that was just now, a tap at that spot within the guard window is swallowed (ui/swallowTap, the same
// guard as the time sheet's Apply). Keyboard and Escape closes have no spot: nothing is swallowed.

/** The last finger or pointer down anywhere (screen point, what it landed on, its event timestamp). */
let lastDown: { x: number; y: number; t: number; target: Element | null } | null = null;
/** A tap within this long of the closing one, at its spot, is the same tap (the app's TAP_GUARD_MS). */
export const CLOSE_GUARD_MS = 350;
/** A down longer ago than this did not close the sheet (a timer or a swipe did): nothing is guarded. */
const CLOSE_STALE_MS = 1000;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastDown = { x: e.clientX, y: e.clientY, t: e.timeStamp, target: e.target instanceof Element ? e.target : null };
    },
    { capture: true, passive: true },
  );
}

/**
 * Called when a sheet leaves the stack. Its spot is guarded only when a tap ON that sheet just closed
 * it (Done, Close, the backdrop, a menu item): a sheet closed by a route change, a timer or a tap
 * elsewhere guards nothing (PLAN M17 round 5).
 */
function noteClose(root: HTMLElement): void {
  if (!lastDown || performance.now() - lastDown.t >= CLOSE_STALE_MS) return;
  if (!lastDown.target || !root.contains(lastDown.target)) return;
  // Only what lay under the closed sheet is guarded: a tap on a sheet still open (the picker under a
  // nested sheet that just closed) goes through at once.
  // A row that picks what Start starts ([data-start-waits]: a gym, a day), never the scrim, the grabber or Back.
  guardTap(lastDown.x, lastDown.y, lastDown.t, CLOSE_GUARD_MS, (target) => stack.some((root) => root.contains(target)), !!lastDown.target.closest('[data-start-waits]'));
}
