import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_RUN_SETUP, readLive } from '../../lib/run';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { freshApp, phone, run, settle } from './enginePhone';

// SPEC 13.3 and PLAN 4.3: a killed app restores the unfinished run, paused.
// Audit MAJOR: bughunt-1128-1312-tests item 2 / bughunt-1128-1328-general item 2.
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

async function savedRun() {
  const app = await freshApp();
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  run(0, 20);
  phone.winEvents.dispatchEvent(new Event('pagehide'));
  await settle();
  const id = app.engine.get().live!.id;
  const { readLiveRun } = await import('../../db/runs');
  const saved = await readLiveRun(app.db);
  expect(saved?.row.id).toBe(id);
  expect(saved!.row.points.length).toBeGreaterThan(1);
  return saved!;
}

// PLAN 4.3; audit MAJOR recovery read failure (both item 2 reports).
it.fails('does not replace the unfinished run or snapshot when recovery read fails and Start is attempted', async () => {
  const saved = await savedRun();
  const app = await freshApp();
  const filter = vi.spyOn(app.db.runs, 'filter').mockImplementationOnce(() => { throw new Error('injected recovery read failure'); });
  await app.engine.restore();
  expect(filter).toHaveBeenCalledOnce();
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  const { readLiveRun } = await import('../../db/runs');
  expect(await readLiveRun(app.db), 'the original unfinished run and its snapshot remain recoverable').toEqual(saved);
  expect(await app.db.runs.count(), 'no second unfinished run is created').toBe(1);
});

// PLAN 4.3; audit MAJOR recovery read failure (both item 2 reports).
it.fails('retries a failed recovery read and restores the original run paused', async () => {
  const saved = await savedRun();
  const app = await freshApp();
  const filter = vi.spyOn(app.db.runs, 'filter').mockImplementationOnce(() => { throw new Error('injected recovery read failure'); });
  await app.engine.restore();
  expect(filter).toHaveBeenCalledOnce();
  await app.engine.restore();
  expect(app.engine.get().live?.id, 'Retry must recover the saved run').toBe(saved.row.id);
  expect(readLive(app.engine.get().live!).status).toBe('paused');
});
