import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { settle, stubPhone } from './enginePhone';

// PLAN R6 (3): the run countdown already counts as a run for app updates (the run exists only at GO,
// and a reload during the count would drop it), and the real "need refresh" path rechecks activity
// right before it applies the new version.

type Options = { onNeedRefresh?: () => void };
let options: Options = {};
const updateSW = vi.fn(() => Promise.resolve());

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
  updateSW.mockClear();
});
afterEach(async () => {
  const { setUpdateReady } = await import('../../lib/pwaUpdate');
  setUpdateReady(null);
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock('virtual:pwa-register');
});

async function freshApp() {
  vi.resetModules();
  stubPhone();
  vi.stubGlobal('navigator', Object.assign(navigator, { serviceWorker: {} }));
  vi.doMock('virtual:pwa-register', () => ({ registerSW: (o: Options) => ((options = o), updateSW) }));
  const { runEngine } = await import('../useRunEngine');
  const pwa = await import('../../pwa');
  const updates = await import('../../lib/pwaUpdate');
  pwa.registerAppUpdates();
  return { engine: runEngine, ...pwa, ...updates };
}

describe('app update and the run countdown (PLAN R6 3)', () => {
  it('idle: the new version applies', async () => {
    await freshApp();
    options.onNeedRefresh!();
    await vi.waitFor(() => expect(updateSW).toHaveBeenCalledWith(true));
  });

  it('during the countdown it waits; once the countdown is cancelled the tap applies it', async () => {
    const { engine, appActivity, isUpdateReady, applyUpdate } = await freshApp();
    engine.warmGps();
    expect((await appActivity()).run).toBe(true);
    options.onNeedRefresh!();
    await vi.waitFor(() => expect(isUpdateReady()).toBe(true));
    expect(updateSW).not.toHaveBeenCalled();
    engine.coolGps();
    expect((await appActivity()).run).toBe(false);
    expect(await applyUpdate()).toBe(true);
    expect(updateSW).toHaveBeenCalledWith(true);
  });

  it('from the countdown to GO to the end, the run counts the whole way', async () => {
    const { engine, appActivity } = await freshApp();
    engine.warmGps();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    expect((await appActivity()).run).toBe(true);
    await engine.end();
    engine.closeFinished();
    expect((await appActivity()).run).toBe(false);
  });

  it('a workout started after "need refresh" fired, before the apply, keeps it waiting', async () => {
    const { isUpdateReady } = await freshApp();
    const { startWorkout } = await import('../../db/workouts');
    options.onNeedRefresh!();
    await startWorkout('g');
    await vi.waitFor(() => expect(isUpdateReady()).toBe(true));
    expect(updateSW).not.toHaveBeenCalled();
  });
});
