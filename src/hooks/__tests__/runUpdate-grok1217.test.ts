import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { freshApp, settle } from './enginePhone';
import { DEFAULT_RUN_SETUP } from '../../lib/run';

afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.unstubAllGlobals();
});

it('holds a takeover through the finished summary until it closes', async () => {
  const { engine } = await freshApp();
  await import('../useRunEngine');
  const { liveRunInMemory } = await import('../../lib/liveRunProbe');
  const { takeoverReloader, setUpdateReady, applyUpdate } = await import('../../lib/pwaUpdate');
  let tick = () => {};
  const reload = vi.fn();
  const takeover = takeoverReloader(async () => ({ workout: false, run: liveRunInMemory() }), reload, (fn) => { tick = fn; return () => {}; });
  engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  expect(await takeover()).toBe(false);
  await engine.end();
  expect(engine.get().finished).not.toBeNull();
  tick();
  await settle();
  expect(reload).not.toHaveBeenCalled();
  expect(await applyUpdate()).toBe(false);
  engine.closeFinished();
  tick();
  await settle();
  expect(reload).toHaveBeenCalledOnce();
  setUpdateReady(null);
});
