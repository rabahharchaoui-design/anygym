import { afterEach, describe, expect, it } from 'vitest';
import { observeSizeNextFrame } from '../observeSize';

// PLAN FL1 part 2: the size watcher never runs its work inside the ResizeObserver's own callback
// (WebKit reported "ResizeObserver loop completed with undelivered notifications" on the Check
// this set sheet); it books one animation frame, and the work runs there.
type G = { ResizeObserver?: unknown; requestAnimationFrame?: unknown; cancelAnimationFrame?: unknown };
const g = globalThis as unknown as G;
const saved = { ResizeObserver: g.ResizeObserver, requestAnimationFrame: g.requestAnimationFrame, cancelAnimationFrame: g.cancelAnimationFrame };
afterEach(() => Object.assign(g, saved));

function fakes() {
  const observers: { cb: () => void; targets: Element[]; on: boolean }[] = [];
  const frames = new Map<number, () => void>();
  let id = 0;
  g.ResizeObserver = class {
    o: (typeof observers)[number];
    constructor(cb: () => void) {
      this.o = { cb, targets: [], on: true };
      observers.push(this.o);
    }
    observe(t: Element) {
      this.o.targets.push(t);
    }
    disconnect() {
      this.o.on = false;
    }
  };
  g.requestAnimationFrame = (fn: () => void) => (frames.set(++id, fn), id);
  g.cancelAnimationFrame = (n: number) => frames.delete(n);
  const resize = () => observers.filter((o) => o.on).forEach((o) => o.cb());
  const frame = () => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((fn) => fn());
  };
  return { observers, frames, resize, frame };
}

describe('observeSizeNextFrame', () => {
  it('runs the work on the next frame, never in the observer callback, once per frame', () => {
    const f = fakes();
    let runs = 0;
    const el = {} as Element;
    observeSizeNextFrame(el, () => runs++);
    expect(f.observers[0]!.targets).toEqual([el]);
    f.resize();
    f.resize();
    expect(runs).toBe(0);
    expect(f.frames.size).toBe(1);
    f.frame();
    expect(runs).toBe(1);
    f.resize();
    f.frame();
    expect(runs).toBe(2);
  });

  it('disconnects and cancels a booked frame', () => {
    const f = fakes();
    let runs = 0;
    const stop = observeSizeNextFrame({} as Element, () => runs++);
    f.resize();
    stop();
    expect(f.frames.size).toBe(0);
    expect(f.observers[0]!.on).toBe(false);
    f.frame();
    expect(runs).toBe(0);
  });

  it('does nothing without ResizeObserver', () => {
    g.ResizeObserver = undefined;
    expect(() => observeSizeNextFrame({} as Element, () => {})()).not.toThrow();
  });
});
