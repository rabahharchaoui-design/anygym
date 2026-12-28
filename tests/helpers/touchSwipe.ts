// PLAN 7.5: one finger's stroke from any point of the screen, on whatever lies there (tests/helpers/touch.ts
// strokes a named card). Chromium: real touch input (CDP), so the browser scrolls, honors touch-action and
// cancels pointers itself. WebKit has no such input: the page gets the events an iPhone sends for the same
// finger, touch events and pointer events of type touch together, and where touch-action (and the page's own
// preventDefault) leave the pan to the browser, the pointer is cancelled and the scroller under the finger
// moves, as Safari does.
import type { Page } from '../fixtures';
import { cdpGesture } from './touch';

/** `restMs`: how long the finger rests at the end before it lifts. `captured` (WebKit; Chromium does it itself): the
 * pointer stays with the element it went down on, as every touch does by the Pointer Events spec (implicit capture). */
export type Stroke = { x: number; y: number; dx: number; dy: number; steps?: number; stepMs?: number; holdMs?: number; restMs?: number; captured?: boolean };

export async function touchSwipe(page: Page, { x, y, dx, dy, steps = 6, stepMs = 12, holdMs = 0, restMs = 0, captured = false }: Stroke): Promise<void> {
  const path = { x, y, dx, dy, steps, stepMs, holdMs, restMs, captured };
  if (page.context().browser()?.browserType().name() === 'chromium') return cdpGesture(page, path);
  await page.evaluate(webkitStroke, path);
}

/** Runs in the page. */
async function webkitStroke(p: Required<Stroke>): Promise<void> {
  const ID = 41;
  const SLOP = 10; // a finger is still a tap until it has gone this far
  const el = document.elementFromPoint(p.x, p.y);
  if (!el) return;
  // WebKit builds a Touch only through document.createTouch (its Touch constructor is closed).
  type Legacy = { createTouch(view: Window, target: EventTarget, id: number, pageX: number, pageY: number, screenX: number, screenY: number): Touch; createTouchList(...touches: Touch[]): TouchList };
  const doc = document as unknown as Legacy;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // The browser does not know this pointer, so taking hold of it (setPointerCapture) is kept here.
  let holder: Element | null = null;
  const proto = Element.prototype;
  const own = { set: proto.setPointerCapture, release: proto.releasePointerCapture, has: proto.hasPointerCapture };
  proto.setPointerCapture = function (id) { if (id === ID) holder = this; else own.set.call(this, id); };
  proto.releasePointerCapture = function (id) { if (id === ID) holder = null; else own.release.call(this, id); };
  proto.hasPointerCapture = function (id) { return id === ID ? holder === this : own.has.call(this, id); };

  const touch = (type: string, x: number, y: number) => {
    const t = doc.createTouch(window, el, ID, x + scrollX, y + scrollY, x, y);
    const down = (type === 'touchend' || type === 'touchcancel' ? doc.createTouchList() : doc.createTouchList(t)) as unknown as Touch[];
    return el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: down, targetTouches: down, changedTouches: doc.createTouchList(t) as unknown as Touch[] }));
  };
  const pointer = (type: string, x: number, y: number) => {
    const to = holder ?? (type === 'pointerdown' ? el : (document.elementFromPoint(x, y) ?? el));
    to.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: type !== 'pointercancel', composed: true, pointerId: ID, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0 }));
  };
  /** The scroller a pan along this axis moves, or null when the page keeps the finger (touch-action). */
  const scroller = (upright: boolean): Element | null => {
    let found: Element | null = null;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      const allowed = s.touchAction === 'auto' || s.touchAction === 'manipulation' || s.touchAction.includes(upright ? 'pan-y' : 'pan-x');
      if (!allowed) return null;
      const room = upright ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth;
      if (room > 1 && /auto|scroll/.test(upright ? s.overflowY : s.overflowX)) { found = e; break; }
    }
    return found;
  };

  try {
    pointer('pointerdown', p.x, p.y);
    if (p.captured) holder ??= el;
    let kept = !touch('touchstart', p.x, p.y);
    if (p.holdMs) await wait(p.holdMs);
    let pan: Element | null = null;
    let decided = false;
    let [lastX, lastY] = [p.x, p.y];
    for (let i = 1; i <= p.steps; i++) {
      await wait(p.stepMs);
      const x = p.x + (p.dx * i) / p.steps;
      const y = p.y + (p.dy * i) / p.steps;
      if (!pan) pointer('pointermove', x, y);
      if (!touch('touchmove', x, y)) kept = true;
      if (!decided && Math.hypot(x - p.x, y - p.y) >= SLOP) {
        decided = true;
        pan = kept ? null : scroller(Math.abs(p.dy) >= Math.abs(p.dx));
        if (pan) pointer('pointercancel', x, y);
      }
      if (pan) pan.scrollBy({ left: lastX - x, top: lastY - y, behavior: 'instant' });
      [lastX, lastY] = [x, y];
    }
    if (p.restMs) await wait(p.restMs);
    if (!pan) pointer('pointerup', lastX, lastY);
    touch('touchend', lastX, lastY);
  } finally {
    proto.setPointerCapture = own.set;
    proto.releasePointerCapture = own.release;
    proto.hasPointerCapture = own.has;
  }
}
