// Grok run audit 1222-1520 (MAJOR): the app closed mid-run, Resume, and the phone's first answer is its
// last raw fix. The guard took it for new unless it sat within 2 m of the saved dot, but the dot is the
// estimate, a few metres behind the raw fixes at poor accuracy: the line restarted there, the real fixes
// after it were dropped as faster than 8 m/s, and after 15 s the run called it a GPS gap: those 15 s
// (45 m at 3 m/s) never joined the run. A replay through the live run, the snapshot and the restore.
import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN_SETUP } from '../goal';
import { isReplay, liveStep, parseSnapshot, replayGuard, restoreLive, startLive, toSnapshot, liveRow, readLive, REPLAY_NEAR_M, type LiveRun } from '..';

const T0 = 1_700_000_000_000;
const M = 111_320;
/** A fix `east`, `north` metres from the start, `sec` into the run. */
const at = (east: number, north: number, sec: number, accuracy: number) => ({ lat: 48 + north / M, lng: 2 + east / (M * Math.cos((48 * Math.PI) / 180)), t: T0 + sec * 1000, accuracy });
type Fix = ReturnType<typeof at>;
const step = (run: LiveRun, f: Fix) => liveStep(run, { type: 'fix', point: f, now: f.t });

/** The jog to where the app died: 100 s at 3 m/s, east, or east then north for the last 20 s (a turn). */
function before(accuracy: number, turn: boolean): Fix[] {
  return Array.from({ length: 101 }, (_, s) => (turn && s > 80 ? at(240, 3 * (s - 80), s, accuracy) : at(3 * s, 0, s, accuracy)));
}

/** The app closed at 100 s, opened again at 200 s; Resume; the phone's last raw fix first, then 30 s of jogging on. */
function resumeAfterKill(accuracy: number, turn: boolean, guardRule: (dot: LiveRun['here'], preFlush: LiveRun['here'], fix: Fix) => boolean) {
  const fixes = before(accuracy, turn);
  let run = startLive({ id: 'k', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  for (const f of fixes) run = step(run, f);
  const snap = parseSnapshot(JSON.stringify(toSnapshot(run, T0 + 100_000)), 'k');
  const row = liveRow(run);
  const preFlush = run.points[run.points.length - 1] ?? null;
  let back = restoreLive(row, snap, { unit: 'km', autoPause: true }, T0 + 200_000);
  const atResume = readLive(back).distanceM;
  const movingAtResume = readLive(back).movingSec;
  back = liveStep(back, { type: 'resume' });
  const last = fixes[fixes.length - 1]!;
  const stale = { ...last, t: T0 + 200_000 };
  if (!guardRule(back.here, preFlush, stale)) back = step(back, stale);
  // Jogging on from 600 m east (or the turn's line), 3 m/s, a fix every second.
  const start = turn ? { e: 240, n: 60 + 300 } : { e: 600, n: 0 };
  const breaksBefore = back.breaks.length;
  for (let s = 1; s <= 30; s++) back = step(back, turn ? at(start.e, start.n + 3 * s, 200 + s, accuracy) : at(start.e + 3 * s, 0, 200 + s, accuracy));
  return { moved: readLive(back).movingSec - movingAtResume, added: readLive(back).distanceM - atResume, gaps: back.breaks.slice(breaksBefore).filter((b) => b.kind === 'gap').length };
}

const fixed = (dot: LiveRun['here'], _pre: LiveRun['here'], fix: Fix) => isReplay(replayGuard(null, dot), fix);
/** s4-run before the fix: the dot was the track's end before the withheld leg joined it, and the replay had to sit within 2 m of it. */
const old2m = (_dot: LiveRun['here'], pre: LiveRun['here'], fix: Fix) => !!pre && Math.hypot((pre.lat - fix.lat) * M, (pre.lng - fix.lng) * M * Math.cos((48 * Math.PI) / 180)) <= REPLAY_NEAR_M;

describe('Resume after the app was closed: the replayed fix (Grok run audit 1222-1520)', () => {
  for (const [name, accuracy, turn] of [['straight, 20 m', 20, false], ['a turn, 20 m', 20, true], ['straight, 40 m', 40, false]] as const) {
    it(`${name}: the distance keeps growing, no gap, the first 15 s (45 m) are in the run`, () => {
      const r = resumeAfterKill(accuracy, turn, fixed);
      expect(r.gaps).toBe(0);
      // RUN15 agrees: the 100 s the app was closed are no moving time; the first good fix after Resume starts the clock again.
      expect(r.moved).toBe(29);
      expect(r.added).toBeGreaterThan(80); // 29 steps of 3 m after the first fix starts the new piece
      // The old 2 m guard kept the stale fix: the line restarted there and the next 15 s were lost.
      const was = resumeAfterKill(accuracy, turn, old2m);
      expect(was.added).toBeLessThan(r.added - 40);
    });
  }

  it('the guard still drops the replay: a fix exactly the last raw one, or near the dot, never adds distance or time', () => {
    const fixes = before(5, false);
    let run = startLive({ id: 'g', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    for (const f of fixes) run = step(run, f);
    const last = fixes[fixes.length - 1]!;
    expect(isReplay(replayGuard({ lat: last.lat, lng: last.lng }, run.here), last)).toBe(true);
    expect(isReplay(replayGuard({ lat: last.lat, lng: last.lng }, run.here), at(301, 0, 0, 5))).toBe(false);
    // From the dot: within its accuracy (at least REPLAY_NEAR_M) is the replay; further is a new fix.
    expect(isReplay(replayGuard(null, run.here), at(300, 0, 0, 5))).toBe(true);
    expect(isReplay(replayGuard(null, { ...run.here!, accuracy: 0 }), at(300 + REPLAY_NEAR_M + 1, 0, 0, 5))).toBe(false);
    expect(isReplay(replayGuard(null, run.here), at(340, 0, 0, 5))).toBe(false);
    expect(isReplay(null, last)).toBe(false);
  });

  it('the restored dot is the end of the track after the withheld leg joins it, not the point before (snapshot)', () => {
    const fixes = before(20, false);
    let run = startLive({ id: 'h', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
    for (const f of fixes) run = step(run, f);
    const back = restoreLive(liveRow(run), parseSnapshot(JSON.stringify(toSnapshot(run, T0 + 100_000)), 'h'), { unit: 'km', autoPause: true }, T0 + 200_000);
    const end = back.points[back.points.length - 1]!;
    expect([back.here?.lat, back.here?.lng, back.here?.t]).toEqual([end.lat, end.lng, end.t]);
  });
});
