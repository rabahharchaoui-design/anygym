// Review of the first offline demo fix: the gym's save asked for once and dropped (the page hidden or
// offline in the idle gap, its file not fetched) is asked for again, in the same visit.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let win: EventTarget;
let doc: EventTarget & { visibilityState: string };
let online: boolean;
let idles: Array<() => void>;
const flush = () => vi.advanceTimersByTimeAsync(0);
const release = async () => {
  idles.splice(0).forEach((go) => go());
  await flush();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  win = new EventTarget();
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  online = true;
  idles = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function rig(load?: () => Promise<{ startGymPhotoWarm: (urls: readonly string[]) => () => void }>) {
  const stopped = vi.fn();
  const start = vi.fn(() => stopped);
  const file = vi.fn(load ?? (async () => ({ startGymPhotoWarm: start })));
  const { gymWarmStart } = await import('../gymWarmStart');
  const w = gymWarmStart(['a'], { idle: () => new Promise<void>((go) => idles.push(go)), online: () => online }, file);
  return { w, start, file, stopped };
}

it('starts once, however often it is asked, and never before it is asked', async () => {
  const { w, start, stopped } = await rig();
  win.dispatchEvent(new Event('pageshow'));
  await release();
  expect(start).not.toHaveBeenCalled();
  w.go();
  w.go();
  await release();
  win.dispatchEvent(new Event('online'));
  await release();
  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith(['a']);
  w.stop();
  expect(stopped).toHaveBeenCalledTimes(1);
});

it('the page left in the idle gap: starts when it is back', async () => {
  const { w, start } = await rig();
  w.go();
  win.dispatchEvent(new Event('pagehide'));
  await release();
  expect(start).not.toHaveBeenCalled();
  win.dispatchEvent(new Event('pageshow'));
  await release();
  expect(start).toHaveBeenCalledTimes(1);
});

it('hidden in the idle gap: starts when it is visible again', async () => {
  const { w, start } = await rig();
  w.go();
  doc.visibilityState = 'hidden';
  await release();
  expect(start).not.toHaveBeenCalled();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  await release();
  expect(start).toHaveBeenCalledTimes(1);
});

it('offline in the idle gap, or already when asked: starts when back online', async () => {
  for (const already of [false, true]) {
    online = !already;
    const { w, start } = await rig();
    w.go();
    online = false;
    await release();
    expect(start).not.toHaveBeenCalled();
    online = true;
    win.dispatchEvent(new Event('online'));
    await release();
    expect(start).toHaveBeenCalledTimes(1);
    w.stop();
  }
});

it('its file not fetched: tried again after 30 s, then 2 min, never in a loop; back online at once', async () => {
  const { w, file } = await rig(() => Promise.reject(new TypeError('Importing a module script failed')));
  w.go();
  await release();
  expect(file).toHaveBeenCalledTimes(1);
  win.dispatchEvent(new Event('pageshow'));
  await vi.advanceTimersByTimeAsync(29_000);
  await release();
  expect(file).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1_000);
  await release();
  expect(file).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(119_000);
  await release();
  expect(file).toHaveBeenCalledTimes(2);
  win.dispatchEvent(new Event('online'));
  await release();
  expect(file).toHaveBeenCalledTimes(3);
  w.stop();
  await vi.advanceTimersByTimeAsync(3_600_000);
  await release();
  expect(file).toHaveBeenCalledTimes(3);
});
