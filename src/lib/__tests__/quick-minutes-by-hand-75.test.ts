// PLAN 7.5: Quick's minutes against numbers worked out by hand from SPEC 7.4's own rule: 40 s
// a set (a hold: its own time), its rest (a superset: once per round), 60 s per exercise change. The other Quick specs compare a card's
// minutes with quickMinutes itself, so a wrong estimator would agree with them.
import { describe, expect, it } from 'vitest';
import { quickMinutes, type DayRow } from '../quickStyles/estimate';

const move = (id: string, sets: number, restSec: number, extra: Partial<DayRow> = {}): DayRow => ({ id, name: id, sets, restSec, reps: 10, ...extra });

describe('Quick minutes by hand (SPEC 7.4)', () => {
  it('three moves with their own rests', () => {
    // squat 4 x (40 + 150) = 760, bench 3 x (40 + 120) = 480, curl 3 x (40 + 60) = 300,
    // 2 changes x 60 = 120. 1660 s = 27.7 min.
    expect(quickMinutes([move('squat', 4, 150, { reps: 6 }), move('bench', 3, 120), move('curl', 3, 60, { reps: [12, 15] })])).toBe(28);
  });
  it('five short moves: every change counts', () => {
    // 5 moves x 3 x (40 + 60) = 1500, 4 changes x 60 = 240. 1740 s = 29 min exactly.
    expect(quickMinutes(['a', 'b', 'c', 'd', 'e'].map((id) => move(id, 3, 60)))).toBe(29);
  });
  it('one move alone has no change, and its reps do not change the 40 s', () => {
    // 5 x (40 + 180) = 1100 s = 18.3 min, for 3 reps as for 20.
    expect(quickMinutes([move('deadlift', 5, 180, { reps: 3 })])).toBe(18);
    expect(quickMinutes([move('deadlift', 5, 180, { reps: 20 })])).toBe(18);
  });

  // PLAN 7.5's finding, settled Dec 27: SPEC 7.4 now says it the app's way.
  it('a superset rests once per round, not after each of its moves', () => {
    // 6 sets x 40 = 240, 3 rounds x 90 = 270, 1 change x 60. 570 s = 9.5, so 10 min.
    expect(quickMinutes([move('row', 3, 90, { group: 1 }), move('press', 3, 90, { group: 1 })])).toBe(10);
  });
  it('a hold counts its own seconds, not 40', () => {
    // squat 4 x (40 + 120) = 640, plank 3 x (30 + 60) = 270, 1 change x 60. 970 s = 16.2, so 16 min.
    expect(quickMinutes([move('squat', 4, 120), { id: 'plank', name: 'plank', sets: 3, seconds: 30, restSec: 60 }])).toBe(16);
  });
});
