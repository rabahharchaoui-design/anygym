// idleAfterPaint in a page without frames: a browser stops them while the page is hidden, so a ✓ tapped
// just before leaving waited for its write until the return.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { idleAfterPaint, whenVisible } from '../afterPaint';

let doc: EventTarget & { visibilityState: string };
let frames: Array<() => void>;
beforeEach(() => {
  frames = [];
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const page = new EventTarget();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page));
  vi.stubGlobal('dispatchEvent', page.dispatchEvent.bind(page));
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => frames.push(fn));
});
afterEach(() => vi.unstubAllGlobals());
const settle = () => new Promise((r) => setTimeout(r, 5));
const hide = () => {
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
};

it('visible: waits for two frames, then the idle task', async () => {
  let done = false;
  void idleAfterPaint().then(() => (done = true));
  await settle();
  expect(done).toBe(false);
  frames.shift()!();
  await settle();
  expect(done).toBe(false);
  frames.shift()!();
  await settle();
  expect(done).toBe(true);
});

it('hidden: resolves without a frame', async () => {
  doc.visibilityState = 'hidden';
  await idleAfterPaint();
  expect(frames).toHaveLength(0);
});

it('hidden while waiting: every wait ends at once, in the order they began', async () => {
  const order: number[] = [];
  for (const n of [1, 2, 3]) void idleAfterPaint().then(() => order.push(n));
  frames.shift()!(); // the first is one frame ahead
  hide();
  await settle();
  expect(order).toEqual([1, 2, 3]);
});

it('pagehide ends the wait; a visibilitychange to visible does not', async () => {
  let done = false;
  void idleAfterPaint().then(() => (done = true));
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(done).toBe(false);
  globalThis.dispatchEvent(new Event('pagehide'));
  await settle();
  expect(done).toBe(true);
});

it('whenVisible: at once in a visible page, on return in a hidden one, once, and never after its cancel', () => {
  const fn = vi.fn();
  whenVisible(fn);
  expect(fn).toHaveBeenCalledTimes(1);
  hide();
  whenVisible(fn);
  const cancelled = vi.fn();
  whenVisible(cancelled)();
  expect(fn).toHaveBeenCalledTimes(1);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(fn).toHaveBeenCalledTimes(2);
  expect(cancelled).not.toHaveBeenCalled();
});
