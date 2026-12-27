// PLAN 7.5: Quick's minutes against numbers worked out by hand from SPEC 7.4's own rule, "sum over sets
// of (40s work + rest) + 60s per exercise change + warmups". The other Quick specs compare a card's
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

  // FINDING (PLAN 7.5), the words of SPEC 7.4 and the estimator differ on two things. What a person
  // sees: a Quick workout with a superset or a short hold says fewer minutes than SPEC's sentence
  // gives. plans.test.ts asks for the app's way on purpose ("a hold counts its own time; a pair rests
  // once per round"), so most likely SPEC 7.4 needs those words, not the app a fix. Until one of them
  // changes, SPEC's literal number is an expected failure here.
  it.fails('a superset, by SPEC 7.4 as written: 14 min (the app says 10)', () => {
    // As written: 6 sets x (40 + 90) = 780, 1 change x 60. 840 s = 14 min.
    // The app rests once a round: 6 x 40 + 3 x 90 + 60 = 570 s = 9.5, so 10.
    expect(quickMinutes([move('row', 3, 90, { group: 1 }), move('press', 3, 90, { group: 1 })])).toBe(14);
  });
  // The same finding, for a hold: SPEC's 40 s for every set against the hold's own seconds.
  it.fails('a 30 s hold, by SPEC 7.4 as written: 17 min (the app says 16)', () => {
    // As written: squat 4 x (40 + 120) = 640, plank 3 x (40 + 60) = 300, 1 change. 1000 s = 16.7 min.
    // The app counts the hold's own 30 s: 640 + 3 x (30 + 60) + 60 = 970 s = 16.2, so 16.
    expect(quickMinutes([move('squat', 4, 120), { id: 'plank', name: 'plank', sets: 3, seconds: 30, restSec: 60 }])).toBe(17);
  });
});
