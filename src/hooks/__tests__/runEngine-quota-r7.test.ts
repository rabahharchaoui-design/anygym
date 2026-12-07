import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { PICTURE_CACHES } from '../../lib/photoWarm';
import { freshApp, phone, run, settle } from './enginePhone';

// PLAN R7 (4): R6's storage full path for the run's first save and for End too: the picture cache
// is freed once and the write tried once more; still full, the usual unsaved path.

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

describe('run first save and End on a full phone (PLAN R7 4)', () => {
  it('the first save finds storage full once: pictures go, the run row lands', async () => {
    const { engine, db } = await freshApp();
    let fails = 1;
    db.runs.hook('creating', () => {
      if (fails > 0) {
        fails--;
        throw quota();
      }
    });
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(await db.runs.get(engine.get().live!.id)).toBeDefined();
  });

  it('End finds storage full once: pictures go, the run is finished and saved', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    run(0, 10);
    await settle();
    let fails = 1;
    db.runs.hook('updating', () => {
      if (fails > 0) {
        fails--;
        throw quota();
      }
    });
    await engine.end();
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(engine.get().saveFailed).toBe(false);
    expect(engine.get().finished).not.toBeNull();
  });

  it('End still full after freeing: not saved, the run stays to end again', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    db.runs.hook('updating', () => {
      throw quota();
    });
    await engine.end();
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(engine.get().saveFailed).toBe(true);
    expect(engine.get().live).not.toBeNull();
  });
});
