import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHold, type HoldBind } from '../useHold';

// Full suite, Dec 26: in WebKit a tap near the edge of "Hold to end" lifted on the row around the button, so
// the button got lostpointercapture and no pointerup: the hold ran on alone and one tap ended the run. A hold
// may finish only while its finger is still down.

let now = 0;
let frames = new Map<number, () => void>();
let nextFrame = 1;
let win: EventTarget;
let doc: EventTarget & { visibilityState: string };

beforeEach(() => {
  now = 1000;
  frames = new Map();
  win = new EventTarget();
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => (frames.set(nextFrame, fn), nextFrame++));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => void frames.delete(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** `ms` go by, a frame every 50 ms. */
function pass(ms: number) {
  for (const end = now + ms; now < end; ) {
    now += 50;
    const due = [...frames.values()];
    frames.clear();
    due.forEach((fn) => fn());
  }
}

/** The hook's handlers: rendered once (its refs live on in them), then driven as the button drives them. */
function mount() {
  const done = vi.fn();
  let bind: HoldBind | undefined;
  const Probe = () => {
    bind = useHold(done).bind;
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  // Only now: with a window there, React's server renderer would take itself for a browser.
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { done, bind: bind! };
}

const at = (pointerId = 1, captured = true) =>
  ({ button: 0, pointerId, clientX: 100, clientY: 100, currentTarget: { setPointerCapture: () => undefined, hasPointerCapture: () => captured } }) as unknown as Parameters<HoldBind['onPointerDown']>[0];
const lift = (type: string, pointerId: number) => win.dispatchEvent(Object.assign(new Event(type), { pointerId }));

describe('useHold: a hold never outlives its finger', () => {
  it('a finger kept down for the whole second does it, once', () => {
    const { done, bind } = mount();
    bind.onPointerDown(at());
    pass(900);
    expect(done).not.toHaveBeenCalled();
    pass(2000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  const letsGo: Array<[string, (bind: HoldBind) => void]> = [
    ['lostpointercapture with no pointerup', (b) => b.onLostPointerCapture()],
    ['pointerup beside the button', () => lift('pointerup', 1)],
    ['pointercancel beside the button', () => lift('pointercancel', 1)],
    ['leaving the button with no capture', (b) => b.onPointerLeave(at(1, false))],
    ['the window losing focus', () => win.dispatchEvent(new Event('blur'))],
  ];
  it.each(letsGo)('%s ends the hold, and it never completes', (_, letGo) => {
    const { done, bind } = mount();
    bind.onPointerDown(at());
    pass(50);
    letGo(bind);
    expect(frames.size).toBe(0);
    pass(5000);
    expect(done).not.toHaveBeenCalled();
    // And the next press starts from nothing.
    bind.onPointerDown(at(2));
    pass(1100);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('the app hidden: time away does not count as holding', () => {
    const { done, bind } = mount();
    bind.onPointerDown(at());
    pass(50);
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    now += 60_000; // no frames while hidden
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    pass(5000);
    expect(done).not.toHaveBeenCalled();
  });

  it('a second finger neither keeps a lifted hold going nor, lifting elsewhere, stops one', () => {
    const { done, bind } = mount();
    bind.onPointerDown(at(1));
    pass(500);
    bind.onPointerDown(at(2));
    lift('pointerup', 1);
    pass(5000);
    expect(done).not.toHaveBeenCalled();
    bind.onPointerDown(at(3));
    pass(500);
    lift('pointerup', 9);
    pass(600);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('a captured finger that drifts off the edge keeps its hold', () => {
    const { done, bind } = mount();
    bind.onPointerDown(at());
    pass(50);
    bind.onPointerLeave(at(1, true));
    pass(1100);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
