import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { T0 } from '../../lib/gps/__tests__/fixtures';
import { freshApp, phone, run, settle } from './enginePhone';
import { DEFAULT_RUN_SETUP, goalProgress, liveMovingSec, liveNote, measurableRuns, readLive, runVerdict } from '../../lib/run';

// First-time user review, Dec 26 (items 1 and 2): with location off the start screen says "You can
// still start", and the clock then stood at 0:00 for the whole run. There is no position to wait for,
// so such a run is timed: time only, from GO. A run with location on keeps RUN15's rules.

const sec = (s: number) => vi.setSystemTime(T0 + s * 1000);
const deny = () => {
  for (const w of [...phone.watches.values()]) w.fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
};
type Engine = Awaited<ReturnType<typeof freshApp>>['engine'];
const clock = (engine: Engine) => liveMovingSec(engine.get().live!.tracker, Date.now());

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

describe('a run with location off is timed (first-time user review, Dec 26)', () => {
  it('the clock runs from GO, stands while paused, and the saved run holds the time and says why there is no distance', async () => {
    const { engine, db } = await freshApp();
    engine.warmGps();
    deny();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    sec(40);
    expect(clock(engine)).toBe(40);
    expect(readLive(engine.get().live!).status).toBe('running');
    expect(liveNote(engine.get().live!, 'running', Date.now())).toEqual({ tone: 'wait', text: 'Location is off · only your time is kept' });
    engine.pause();
    sec(100);
    expect(clock(engine)).toBe(40);
    engine.resume();
    sec(120);
    expect(clock(engine)).toBe(60);
    await engine.end();
    const row = (await db.runs.toArray())[0]!;
    expect(row).toMatchObject({ movingSec: 60, distanceM: 0, points: [], timeOnly: true });
    expect(row.heldSec).toBeUndefined();
    expect(runVerdict(row)).toBe('time-only');
    expect(measurableRuns([row]), 'no record and no badge comes from it').toEqual([]);
  });

  it('location refused after GO: the wait for the answer counts nothing, the clock runs from the answer', async () => {
    const { engine } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    sec(6);
    expect(clock(engine)).toBe(0);
    deny();
    expect(clock(engine)).toBe(0);
    sec(16);
    expect(clock(engine)).toBe(10);
    await engine.end();
  });

  it('a Distance goal is not counted down on a guess: it shows, and says it is not measured', async () => {
    const { engine } = await freshApp();
    engine.warmGps();
    deny();
    engine.start({ ...DEFAULT_RUN_SETUP, type: 'distance' }, 'km');
    await settle();
    sec(30);
    const live = engine.get().live!;
    expect(goalProgress(live.goal, readLive(live), 'km')).toEqual({ fraction: 0, reached: false, label: 'Goal 5 km', line: 'Not measured without location' });
    expect(liveNote(live, 'running', Date.now())?.text, 'the goal line says the rest').toBe('Location is off for AnyGym');
    await engine.end();
  });

  it('a phone with no location at all is timed too', async () => {
    const { engine } = await freshApp();
    vi.stubGlobal('navigator', {});
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    sec(20);
    expect(clock(engine)).toBe(20);
    await engine.end();
  });

  it('location on and no fix yet still counts nothing, also when the phone says it is unavailable', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    await settle();
    for (const w of phone.watches.values()) w.fail({ code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    sec(40);
    expect(clock(engine)).toBe(0);
    await engine.end();
    const row = (await db.runs.toArray())[0]!;
    expect(row).toMatchObject({ movingSec: 0 });
    expect(row.timeOnly).toBeUndefined();
    expect(runVerdict(row)).toBe('no-gps');
  });

  it('location refused in the middle of a measured run: the gap rule stays, nothing is timed', async () => {
    const { engine, db } = await freshApp();
    engine.start(DEFAULT_RUN_SETUP, 'km');
    run(0, 60);
    deny();
    sec(120);
    expect(clock(engine)).toBe(60);
    expect(liveNote(engine.get().live!, 'running', Date.now())?.text, 'its distance so far is kept, so never "only your time"').toBe('Location is off for AnyGym');
    await engine.end();
    const row = (await db.runs.toArray())[0]!;
    expect(row.movingSec).toBe(60);
    expect(row.timeOnly).toBeUndefined();
  });

  it('location turned on during a timed run: the track starts, and the time before it never makes a pace', async () => {
    const { engine, db } = await freshApp();
    engine.warmGps();
    deny();
    engine.start({ ...DEFAULT_RUN_SETUP, autoPause: false }, 'km');
    await settle();
    run(30, 130);
    expect(clock(engine)).toBe(130);
    await engine.end();
    const row = (await db.runs.toArray())[0]!;
    expect(row).toMatchObject({ movingSec: 130, heldSec: 30 });
    expect(row.timeOnly).toBeUndefined();
    expect(row.distanceM).toBeCloseTo(300, -1);
    expect(runVerdict(row)).toBe('ok');
  });

  it('a Time goal is reached on the clock alone, and the app closed in between is a pause', async () => {
    const app = await freshApp();
    app.engine.warmGps();
    deny();
    app.engine.start({ ...DEFAULT_RUN_SETUP, type: 'time' }, 'km');
    await settle();
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(readLive(app.engine.get().live!).movingSec, 'each beat counts the time, so the voice can say halfway').toBe(10);
    const again = await freshApp();
    vi.setSystemTime(T0 + 500_000);
    await again.engine.restore();
    expect(clock(again.engine)).toBe(10);
    again.engine.resume();
    vi.setSystemTime(T0 + 505_000);
    expect(clock(again.engine)).toBe(15);
    await again.engine.end();
  });
});
