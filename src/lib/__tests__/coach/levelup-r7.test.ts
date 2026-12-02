// PLAN R7 (1): the Level up hold line speaks for every workout of the week, never for the newest only.
// "N sets fell short of X reps" names each workout's own range bottom; "aim for R reps" only when
// every workout that week had that top, else no line.
import { describe, expect, it } from 'vitest';
import { weeklyLevelUp } from '../../coach';
import { NOW, bar, lift, nov, sess } from './fixtures';

const holding = (l: ReturnType<typeof lift>) => weeklyLevelUp([l], [], NOW)?.holding.map((h) => h.reason);

describe('Level up hold lines cover the whole week (R7 1)', () => {
  it('missed sets in workouts with different ranges: each bottom with its own count', () => {
    // Newest: 8 to 12, one set at 7. Older: 5 to 8, two sets at 4.
    const l = lift({ sessions: [sess(nov(6), [12, 10, 7], bar(200), [8, 12]), sess(nov(3), [6, 4, 4], bar(200), [5, 8])] });
    expect(holding(l)).toEqual(['Holding steady: 1 set fell short of 8 reps and 2 sets fell short of 5 reps']);
  });
  it('missed sets under one range: the one bottom, counted over the week', () => {
    const l = lift({ sessions: [sess(nov(6), [12, 10, 7], bar(200)), sess(nov(3), [9, 7, 6], bar(200))] });
    expect(holding(l)).toEqual(['Holding steady: 3 sets fell short of 8 reps']);
  });
  it('a missed set only in the older workout names that workout\'s bottom', () => {
    const l = lift({ sessions: [sess(nov(6), [12, 12, 12], bar(200), [8, 12]), sess(nov(3), [6, 6, 4], bar(200), [5, 8])] });
    expect(holding(l)).toEqual(['Holding steady: 1 set fell short of 5 reps']);
  });
  it('short of the top with different tops that week: no "aim for" line at all', () => {
    const l = lift({ sessions: [sess(nov(6), [12, 11, 10], bar(200), [8, 12]), sess(nov(3), [8, 8, 8], bar(200), [6, 8])] });
    expect(weeklyLevelUp([l], [], NOW)).toBeNull();
  });
  it('short of the top with one top that week: the line', () => {
    const l = lift({ sessions: [sess(nov(6), [12, 11, 10], bar(200)), sess(nov(3), [12, 12, 12], bar(200))] });
    expect(holding(l)).toEqual(['Holding steady: aim for 12 reps on every set first']);
  });
});
