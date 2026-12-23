import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { DEFAULT_RUN_SETUP, readLiveAt } from '../../lib/run';
import type { Run } from '../../db/types';
import { report, run, settle, stubPhone } from './enginePhone';
import { at } from '../../lib/gps/__tests__/fixtures';

// TF1 (Codex bug hunt Dec 24, item 1): End stops GPS and captures the finished run, then waits for the
// write. While it waits the screen must show the stopped run and nothing on it may change the run:
// a Resume or a second End in that window is not part of what is saved.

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
});

/** A fresh engine whose finished-run write waits until the test lets it go (or fail). */
async function heldEnd() {
  vi.resetModules();
  stubPhone();
  const gate = { calls: [] as Run[], open: () => {}, fail: () => {} };
  vi.doMock('../../db/runs', async (importOriginal) => {
    const real = await importOriginal<typeof import('../../db/runs')>();
    return {
      ...real,
      finishRunRow: (row: Run & { endedAt: number }) => {
        gate.calls.push(row);
        return new Promise<void>((ok, no) => {
          gate.open = () => void real.finishRunRow(row).then(ok, no);
          gate.fail = () => no(new Error('slow phone'));
        });
      },
    };
  });
  const engine = (await import('../runEngine')).runEngine;
  return { engine, gate };
}

describe('run engine: while End is being saved (TF1)', () => {
  it('shows the stopped run and ignores Resume, Pause and a second End until the write lands', async () => {
    const { engine, gate } = await heldEnd();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    run(0, 60);
    await settle();
    vi.setSystemTime(T0 + 61_000);
    const ended = engine.end();
    await settle();
    const s = engine.get();
    expect(s.live && readLiveAt(s.live, Date.now()).status, 'the numbers shown are the stopped run').toBe('paused');
    const shown = readLiveAt(s.live!, Date.now()).movingSec;

    // Two minutes of a slow phone: the clock shown does not go on, and taps change nothing.
    vi.setSystemTime(T0 + 181_000);
    engine.resume();
    engine.pause();
    void engine.end();
    report(at(400, 0, 181));
    await settle();
    expect(readLiveAt(engine.get().live!, Date.now()).status).toBe('paused');
    expect(readLiveAt(engine.get().live!, Date.now()).movingSec).toBe(shown);
    expect(engine.get().ending, 'the screen knows End is saving').toBe(true);

    gate.open();
    await ended;
    await settle();
    expect(gate.calls, 'one finished run is written, not a second End over it').toHaveLength(1);
    const after = engine.get();
    expect(after.ending).toBe(false);
    expect(after.live).toBeNull();
    expect(after.finished?.run.movingSec).toBe(shown);
    expect(after.finished?.run.endedAt).toBe(T0 + 61_000);
    const { getRun } = await import('../../db/runs');
    expect((await getRun(after.finished!.run.id))?.endedAt, 'the stored row is the one End captured').toBe(T0 + 61_000);
  });

  it('a write that fails brings the paused run back with the retry, nothing lost', async () => {
    const { engine, gate } = await heldEnd();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    run(0, 60);
    await settle();
    const before = readLiveAt(engine.get().live!, Date.now());
    const ended = engine.end();
    await settle();
    gate.fail();
    await ended;
    const s = engine.get();
    expect(s.saveFailed).toBe(true);
    const back = readLiveAt(s.live!, Date.now());
    expect(back.status).toBe('paused');
    expect(back.distanceM).toBe(before.distanceM);
    // Resume works again, and End can be tried again.
    engine.resume();
    expect(readLiveAt(engine.get().live!, Date.now()).status).not.toBe('paused');
    const again = engine.end();
    await settle();
    expect(gate.calls).toHaveLength(2);
    gate.open();
    await again;
    expect(engine.get().finished?.run.distanceM).toBe(before.distanceM);
    expect(s.ending).toBe(false);
  });
});
