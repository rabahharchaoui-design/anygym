import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_RUN_SETUP } from '../../lib/run';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { freshApp, phone, run, settle } from './enginePhone';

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
  await app.engine.restore();
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  run(0, 20);
  phone.winEvents.dispatchEvent(new Event('pagehide'));
  await settle();
  const id = app.engine.get().live!.id;
  expect((await app.db.runs.get(id))?.points.length).toBeGreaterThan(1);
  return id;
}

// SPEC 13.3: a killed app restores its unfinished run. Report
// audit-audit-screen-run-20261129.md finding 1: neither awaited read may race Start.
for (const stage of ['run', 'setup'] as const) {
  // Start must wait until both saved-run reads settle.
  it(`blocks a new run while the ${stage} restoration read is pending`, async () => {
    const id = await savedRun();
    const app = await freshApp();
    const runs = await import('../../db/runs');
    const setup = await import('../../db/runSetup');
    let release!: () => void;
    let entered!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const reached = new Promise<void>((resolve) => { entered = resolve; });
    if (stage === 'run') {
      const read = runs.readLiveRun;
      vi.spyOn(runs, 'readLiveRun').mockImplementation(async (...args) => {
        const result = await read(...args); entered(); await gate; return result;
      });
    } else {
      const read = setup.readRunSetup;
      vi.spyOn(setup, 'readRunSetup').mockImplementation(async (...args) => {
        const result = await read(...args); entered(); await gate; return result;
      });
    }
    const restoring = app.engine.restore();
    await reached;
    try {
      app.engine.start(DEFAULT_RUN_SETUP, 'km');
      expect(app.engine.get().live, 'Start must be unavailable during restoration').toBeNull();
    } finally {
      release();
      await restoring;
      await settle();
    }
    expect(app.engine.get().live?.id).toBe(id);
    expect(await app.db.runs.count()).toBe(1);
    expect((await runs.readLiveRun(app.db))?.row.id).toBe(id);
  });
}

// SPEC 12.9 and 13.3: a discarded run must not remain in History. Report
// audit-audit-screen-run-20261129.md finding 3: retain the summary and retry a failed delete.
// A failed delete must leave the summary available for retry.
it('keeps the finished run available until Discard succeeds on retry', async () => {
  const app = await freshApp();
  await app.engine.restore();
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  await app.engine.end();
  const finished = app.engine.get().finished!;
  expect(finished).not.toBeNull();
  let failures = 0;
  const fail = () => { failures++; throw new Error('injected run delete failure'); };
  app.db.runs.hook('deleting', fail);
  try { await app.engine.discardFinished(); }
  finally { app.db.runs.hook('deleting').unsubscribe(fail); }
  expect(failures).toBe(1);
  expect(app.engine.get().finished, 'the summary remains available for retry').toEqual(finished);
  expect(await app.db.runs.get(finished.run.id)).toBeDefined();
  await app.engine.discardFinished();
  expect(app.engine.get().finished).toBeNull();
  expect(await app.db.runs.get(finished.run.id)).toBeUndefined();
});

// TF1-run review: a read for an unfinished run that never answers must not leave Start doing nothing
// after its countdown: after RESTORE_WAIT_MS it is a failed read (the RUNread "Try again"), and Start
// stays refused until a read answers.
it('a restore read that never answers becomes a failed read after the wait, and Try again recovers', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(T0);
  const app = await freshApp();
  const runs = await import('../../db/runs');
  const { RESTORE_WAIT_MS } = await import('../runEngine');
  const spy = vi.spyOn(runs, 'readLiveRun').mockImplementation(() => new Promise(() => undefined));
  void app.engine.restore();
  await settle();
  expect(app.engine.get()).toMatchObject({ ready: false, readFailed: false });
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  expect(app.engine.get().live, 'Start waits while the read has not answered').toBeNull();
  vi.advanceTimersByTime(RESTORE_WAIT_MS);
  expect(app.engine.get()).toMatchObject({ ready: true, readFailed: true, live: null });
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  expect(app.engine.get().live).toBeNull();
  // Try again with a phone that answers: Start works again.
  spy.mockRestore();
  await app.engine.restore();
  expect(app.engine.get()).toMatchObject({ ready: true, readFailed: false, live: null });
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  expect(app.engine.get().live).not.toBeNull();
});
