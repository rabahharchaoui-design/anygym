import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { settle, stubPhone } from './enginePhone';
import { SAVE_EVERY_MS } from '../runEngine';

// PLAN 4.6c (1): the first save of a new run failed, so the run lives only in the engine's memory.
// An app update must wait for it: a reload now would lose the run.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock('../../db/runs');
  vi.doUnmock('virtual:pwa-register');
});

/** Whether the next autosave (saveLiveRun) fails; the first save (startRunRow) fails with firstSaveFails. */
const later = { fails: false, tries: 0 };

async function freshApp(firstSaveFails: boolean) {
  vi.resetModules();
  stubPhone();
  later.fails = false;
  later.tries = 0;
  vi.doMock('virtual:pwa-register', () => ({ registerSW: () => () => Promise.resolve() }));
  vi.doMock('../../db/runs', async (importOriginal) => {
    const real = await importOriginal<typeof import('../../db/runs')>();
    const saveLiveRun: typeof real.saveLiveRun = (...args) => {
      later.tries++;
      return later.fails ? Promise.reject(new Error('quota')) : real.saveLiveRun(...args);
    };
    return { ...real, saveLiveRun, startRunRow: firstSaveFails ? () => Promise.reject(new Error('quota')) : real.startRunRow };
  });
  const { runEngine } = await import('../useRunEngine');
  const { appActivity } = await import('../../pwa');
  return { engine: runEngine, appActivity };
}

describe('app update while a run lives only in memory', () => {
  it('reports a run when the first save failed, so the update waits', async () => {
    const { engine, appActivity } = await freshApp(true);
    expect(await appActivity()).toEqual({ workout: false, run: false });
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    const { getActiveRun } = await import('../../db/runs');
    expect(await getActiveRun()).toBeUndefined();
    expect(await appActivity()).toEqual({ workout: false, run: true });
  });

  it('TF1: a first save that fails shows the warning at once, and it clears only once the run is stored', async () => {
    const { engine } = await freshApp(true);
    const { getActiveRun } = await import('../../db/runs');
    expect(engine.get().autosaveFailed).toBe(false);
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    // Both tries of the first save failed (saveFreeingRoom tries once more): told now, before any 5 s beat.
    expect(later.tries, 'no autosave has run yet').toBe(0);
    expect(engine.get().autosaveFailed, 'the run lives only in memory: the warning shows').toBe(true);
    expect(await getActiveRun()).toBeUndefined();

    // The next beat fails too: the warning stays.
    later.fails = true;
    vi.advanceTimersByTime(SAVE_EVERY_MS);
    await settle();
    expect(later.tries).toBeGreaterThan(0);
    expect(engine.get().autosaveFailed).toBe(true);
    expect(await getActiveRun()).toBeUndefined();

    // The beat after that stores the run: only now does the warning clear.
    later.fails = false;
    vi.advanceTimersByTime(SAVE_EVERY_MS);
    await settle();
    expect((await getActiveRun())?.id, 'the run is stored').toBe(engine.get().live!.id);
    expect(engine.get().autosaveFailed).toBe(false);
    await engine.end();
  });

  it('a run that was saved still counts, and nothing counts once it ended', async () => {
    const { engine, appActivity } = await freshApp(false);
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    expect((await appActivity()).run).toBe(true);
    await engine.end();
    engine.closeFinished();
    expect((await appActivity()).run).toBe(false);
  });
});
