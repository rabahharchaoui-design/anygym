import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { freshApp, phone, settle } from './enginePhone';

// Audit MAJOR RUNread (bughunt-1128-1312-tests item 2, bughunt-1128-1328-general item 2): a failed
// recovery read is not "no run". Start waits (no run, no location watch, SPEC 0) until Try again reads
// the phone; an empty phone read again clears it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('a failed read blocks Start and the countdown GPS until a read succeeds, then a run starts', async () => {
  const app = await freshApp();
  vi.spyOn(app.db.runs, 'orderBy').mockImplementationOnce(() => { throw new Error('injected recovery read failure'); });
  await app.engine.restore();
  expect(app.engine.get()).toMatchObject({ ready: true, readFailed: true, live: null });

  app.engine.warmGps();
  expect(phone.watches.size, 'no location watch before a run can start').toBe(0);
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  expect(app.engine.get().live).toBeNull();
  expect(await app.db.runs.count()).toBe(0);

  // Try again: nothing saved, so the read clears and Start works.
  await app.engine.restore();
  expect(app.engine.get().readFailed).toBe(false);
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  expect(app.engine.get().live).not.toBeNull();
  expect(await app.db.runs.count()).toBe(1);
});

it('a read that works is not a failure', async () => {
  const app = await freshApp();
  await app.engine.restore();
  expect(app.engine.get()).toMatchObject({ ready: true, readFailed: false, live: null });
});
