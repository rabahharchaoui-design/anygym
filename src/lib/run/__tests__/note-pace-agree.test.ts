import { describe, expect, it } from 'vitest';
import { at, T0 } from '../../gps/__tests__/fixtures';
import type { RawPoint } from '../../gps';
import { DEFAULT_RUN_SETUP, liveNote, liveStep, readLiveAt, startLive, type LiveAction, type LiveRun } from '..';

// Grok run audit Dec 25: the line under the big number and the pace must agree. While it says
// "Looking for GPS" (no track yet, or resumed with no new position) no pace is shown: "--".

const rough = (east: number, sec: number): RawPoint => ({ ...at(east, 0, sec, 55), speed: 2.8 });
const good = (east: number, sec: number): RawPoint => ({ ...at(east, 0, sec, 5), speed: 3 });

/** Every step of the run: the note and the pace as the screen reads them at that moment and 3 s later. */
function walk(steps: LiveAction[]): Array<{ looking: boolean; pace: number | null }> {
  let run: LiveRun = startLive({ id: 'r', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: true });
  const out: Array<{ looking: boolean; pace: number | null }> = [];
  let t = T0;
  for (const a of steps) {
    run = liveStep(run, a);
    if (a.type === 'fix') t = a.point.t!;
    else if (a.type === 'pause' && a.now !== undefined) t = a.now;
    for (const now of [t, t + 3000]) {
      const r = readLiveAt(run, now);
      out.push({ looking: liveNote(run, r.status, now)?.text === 'Looking for GPS', pace: r.currentPace });
    }
  }
  return out;
}

describe('"Looking for GPS" and the pace agree', () => {
  it('rough fixes that never agree: looking the whole time, and never a pace', () => {
    const seen = walk(Array.from({ length: 6 }, (_, i) => ({ type: 'fix' as const, point: rough(i * 115, i * 5) })));
    expect(seen.every((s) => s.looking)).toBe(true);
    expect(seen.map((s) => s.pace)).toEqual(seen.map(() => null));
  });

  it('settling, running, paused and resumed: whenever the note says looking the pace is null', () => {
    const fixes = (from: number, n: number, x0: number, sec0: number, p: (e: number, s: number) => RawPoint) =>
      Array.from({ length: n }, (_, i) => ({ type: 'fix' as const, point: p(x0 + (from + i) * 15, sec0 + (from + i) * 5) }));
    const seen = walk([
      ...fixes(0, 3, 0, 0, (e, s) => ({ ...at(e, 0, s, 55), speed: 3 })),
      ...fixes(3, 6, 0, 0, good),
      { type: 'pause', now: T0 + 45_000 },
      { type: 'resume' },
      ...fixes(0, 3, 200, 60, good),
    ]);
    for (const s of seen) if (s.looking) expect(s.pace).toBeNull();
    // And the run did show a pace once the track was going (the test is not empty).
    expect(seen.some((s) => !s.looking && s.pace !== null)).toBe(true);
  });
});
