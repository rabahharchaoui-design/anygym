// PLAN POL2: which control opened a sheet or a menu. The last pressed button (or link, or switch row)
// is remembered with its place on screen; a sheet opening within ORIGIN.freshMs of that press grows
// toward it. Opened any other way (a keyboard, the app itself), there is no trigger and nothing changes.
import { ORIGIN } from './motion';
import type { Box } from './origin';

let last: { box: Box; at: number } | null = null;

function remember(e: Event) {
  const el = e.target instanceof Element ? e.target.closest('button, a, [role="button"], label') : null;
  if (!el) return;
  const r = el.getBoundingClientRect();
  last = { box: { left: r.left, top: r.top, width: r.width, height: r.height }, at: performance.now() };
}

if (typeof document !== 'undefined') document.addEventListener('pointerdown', remember, { capture: true, passive: true });

/** The control pressed just now (inside ORIGIN.freshMs), else null. */
export function freshTrigger(): Box | null {
  if (!last || performance.now() - last.at > ORIGIN.freshMs) return null;
  return last.box;
}
