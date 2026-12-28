import { createElement, type MouseEvent, type PointerEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePressHold } from '../usePressHold';

// A press that was a hold, or slid off, eats its own click and no other: iOS can move a tap to a button near the
// finger, and that click comes with no pointerdown of its own.

type Bind = ReturnType<ReturnType<typeof usePressHold<string>>>;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The hook's handlers: rendered once (its refs live on in them), then driven as the button drives them. */
function mount() {
  const tap = vi.fn();
  const hold = vi.fn();
  let bind: Bind | undefined;
  const Probe = () => {
    bind = usePressHold<string>({ ms: 400, onTap: tap, onHold: hold })('plate');
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  // Only now: with a window there, React's server renderer would take itself for a browser.
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout, clearTimeout }));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  return { tap, hold, bind: bind! };
}

const at = (x: number) => ({ button: 0, buttons: 1, pointerId: 1, clientX: x, clientY: 20 }) as unknown as PointerEvent;
const click = (x: number, detail = 1) =>
  ({ detail, clientX: x, clientY: 20, currentTarget: { getBoundingClientRect: () => ({ left: 0, right: 40, top: 0, bottom: 40 }) } }) as unknown as MouseEvent;

describe('usePressHold: a press eats only its own click', () => {
  it('after a hold: its click adds nothing, the next clicks count, though no pointerdown came first', () => {
    const { tap, hold, bind } = mount();
    bind.onPointerDown(at(20));
    vi.advanceTimersByTime(500);
    bind.onPointerUp(at(20));
    bind.onClick(click(20));
    expect(hold).toHaveBeenCalledTimes(1);
    expect(tap).not.toHaveBeenCalled();
    bind.onClick(click(20));
    bind.onClick(click(20));
    expect(tap).toHaveBeenCalledTimes(2);
  });

  it('after a slide off: the same', () => {
    const { tap, hold, bind } = mount();
    bind.onPointerDown(at(20));
    bind.onPointerMove(at(90));
    vi.advanceTimersByTime(500);
    bind.onPointerUp(at(90));
    bind.onClick(click(90));
    expect(hold).not.toHaveBeenCalled();
    expect(tap).not.toHaveBeenCalled();
    // A tap iOS moved here from just beside the button keeps its own spot, outside it.
    bind.onClick(click(42));
    expect(tap).toHaveBeenCalledTimes(1);
  });
});
