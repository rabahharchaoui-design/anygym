import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { freshApp, phone, settle } from './enginePhone';
import { DEFAULT_RUN_SETUP, liveMovingSec } from '../../lib/run';
import { RUN_LIVE_KEY } from '../../db/runs';

// A run with location off, its snapshot gone when the app opens again: the save right after the
// restore replaces the row, so a clock lost there would be lost for good.
const T0 = Date.UTC(2027, 0, 5, 8);
const deny = () => {
  for (const w of [...phone.watches.values()]) w.fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
};

/** Every save asked for so far is written. */
const written = async () => {
  for (let i = 0; i < 20; i++) await settle();
};

beforeEach(() => {
  phone.wakeMode = 'ok';
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('the row keeps its time through the restore, the save after it, a second restore and the end', async () => {
  const app = await freshApp();
  app.engine.warmGps();
  deny();
  app.engine.start(DEFAULT_RUN_SETUP, 'km');
  await settle();
  vi.advanceTimersByTime(60_000);
  await written();
  const rowOf = async (db: typeof app.db) => (await db.runs.toArray())[0]!;
  expect(await rowOf(app.db)).toMatchObject({ movingSec: 60, timeOnly: true });

  for (const later of [500, 900]) {
    await app.db.kv.delete(RUN_LIVE_KEY);
    vi.clearAllTimers(); // the app closed: its beat stops
    const again = await freshApp();
    vi.setSystemTime(T0 + later * 1000);
    await again.engine.restore();
    await written();
    expect(liveMovingSec(again.engine.get().live!.tracker, Date.now())).toBe(60);
    expect(await again.db.kv.get(RUN_LIVE_KEY), 'the save after the restore has run').toBeTruthy();
    expect(await rowOf(again.db)).toMatchObject({ movingSec: 60, timeOnly: true });
    if (later === 500) continue;
    deny();
    again.engine.resume();
    vi.advanceTimersByTime(10_000);
    await written();
    expect(await rowOf(again.db)).toMatchObject({ movingSec: 70, timeOnly: true });
    await again.engine.end();
    expect(await rowOf(again.db)).toMatchObject({ movingSec: 70, timeOnly: true, endedAt: Date.now() });
  }
});
