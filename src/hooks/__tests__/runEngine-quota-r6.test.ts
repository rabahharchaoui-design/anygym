import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { freshApp, phone, run, settle } from './enginePhone';

// PLAN R6 (7): the run autosave finds the phone's storage full (a QuotaExceededError from the put).
// The exercise picture cache is freed once and the save tried again: the run's data wins. If it is
// still full, the usual "could not save" path.

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
let deleted: string[] = [];

beforeEach(() => {
  phone.wakeMode = 'ok';
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
  deleted = [];
  vi.stubGlobal('caches', { delete: async (name: string) => (deleted.push(name), true) });
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('run autosave and a full phone (PLAN R6 7)', () => {
  it('storage full once: the pictures go, the save lands, nothing is said', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    let fails = 1;
    db.runs.hook('updating', () => {
      if (fails > 0) {
        fails--;
        throw quota();
      }
    });
    run(0, 10);
    vi.advanceTimersByTime(5000);
    await settle();
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(engine.get().autosaveFailed).toBe(false);
    const row = await db.runs.get(engine.get().live!.id);
    expect(row!.points.length).toBeGreaterThan(1);
    await engine.end();
  });

  it('still full after freeing: the usual could not save path', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    db.runs.hook('updating', () => {
      throw quota();
    });
    run(0, 10);
    vi.advanceTimersByTime(5000);
    await settle();
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(engine.get().autosaveFailed).toBe(true);
  });

  it('another failure frees nothing', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    db.runs.hook('updating', () => {
      throw new Error('disk');
    });
    run(0, 10);
    vi.advanceTimersByTime(5000);
    await settle();
    expect(deleted).toEqual([]);
    expect(engine.get().autosaveFailed).toBe(true);
  });
});
