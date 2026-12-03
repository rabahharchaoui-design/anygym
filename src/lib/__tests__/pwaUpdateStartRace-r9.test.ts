// PLAN R9 (2): the activity read before an update is applied reads the workout after the slow run
// scan, so a workout that began while the scan ran is seen and the update keeps waiting (SPEC 1.7, 13).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let releaseScan: () => void = () => {};
let scans = 0;

beforeEach(() => {
  vi.resetModules();
  scans = 0;
  vi.doMock('virtual:pwa-register', () => ({ registerSW: () => () => Promise.resolve() }));
  // The run scan is slow: it answers "no run" only when the test lets it.
  vi.doMock('../../db/runs', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../db/runs')>()),
    getActiveRun: () => { scans++; return new Promise<undefined>((done) => { releaseScan = () => done(undefined); }); },
  }));
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.doUnmock('../../db/runs');
  vi.doUnmock('virtual:pwa-register');
});

const tick = () => new Promise((r) => setTimeout(r, 0));

it('a workout started while the run scan is pending counts as active', async () => {
  const { appActivity } = await import('../../pwa');
  const { startWorkout } = await import('../../db/workouts');
  const reading = appActivity();
  await tick();
  await startWorkout('gym');
  releaseScan();
  expect(await reading).toEqual({ workout: true, run: false });
});

it('the update is not applied when a workout starts during the second read', async () => {
  const { appActivity } = await import('../../pwa');
  const { applyWhenIdle, isUpdateReady, setUpdateReady } = await import('../pwaUpdate');
  const { startWorkout } = await import('../../db/workouts');
  const apply = vi.fn();
  const deciding = applyWhenIdle(appActivity, apply);
  await tick();
  releaseScan(); // first read: nothing active
  while (scans < 2) await tick();
  await startWorkout('gym'); // begins while the second run scan is pending
  releaseScan();
  expect(await deciding).toBe(false);
  expect(apply).not.toHaveBeenCalled();
  expect(isUpdateReady()).toBe(true);
  setUpdateReady(null);
});
