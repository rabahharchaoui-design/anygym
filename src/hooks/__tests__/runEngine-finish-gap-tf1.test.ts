import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP, routeOf } from '../../lib/run';
import { freshApp, run, settle } from './enginePhone';

// TF1 (Codex bug hunt Dec 24, test note 9): live-4.3's ending test checks finishRun against liveRow,
// so a route break both of them dropped would still pass. This one ends a run with a GPS hole too
// long to bridge through the engine, reads the row back from the database and checks literal
// numbers: the break's two ends, the distance (none across the hole), the moving time and the
// dashed join. Nothing expected is built with the code under test.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
});
afterEach(async () => {
  const { db } = await import('../../db/schema');
  await db.delete();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('run engine: a finished run with an unbridged GPS hole, read back from the phone', () => {
  it('keeps the break, leaves the hole out of distance and moving time, and draws it dashed', async () => {
    const { engine } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    // 0 to 60 s east at 3 m/s (180 m), then nothing for 400 s (past the 300 s bridge limit), then
    // 60 s more from 1500 m on: the 1320 m across the hole are not known, so not counted.
    run(0, 60);
    run(460, 520, 1500);
    await settle();
    await engine.end();
    const { getRun } = await import('../../db/runs');
    const row = (await getRun(engine.get().finished!.run.id))!;

    expect(row.endedAt).toBe(T0 + 520_000);
    expect(row.gaps).toEqual([[T0 + 60_000, T0 + 460_000]]);
    // Two legs of 180 m (the filter may hold back a few meters at each start), nothing across.
    expect(row.distanceM).toBeGreaterThan(330);
    expect(row.distanceM).toBeLessThan(370);
    // The hole is not moving time (RUN15): about two minutes of running, not nine.
    expect(row.movingSec).toBeGreaterThanOrEqual(110);
    expect(row.movingSec).toBeLessThanOrEqual(135);
    const route = routeOf(row);
    expect(route.map((s) => s.dashedFromPrev)).toEqual([false, true]);
    expect(route[0]!.points.at(-1)!.t).toBe(T0 + 60_000);
    expect(route[1]!.points[0]!.t).toBe(T0 + 460_000);
  });
});
