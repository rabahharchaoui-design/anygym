// PLAN R7 (2), (6): recovery cards speak only for what the log shows.
// (2) "Most lifts felt hard" needs most of ALL last week's lifts; a lift with no effort tap is not hard.
import { describe, expect, it } from 'vitest';
import { deloadSignal, plateauOf } from '../../coach';
import { NOW, bar, lift, nov, sess } from './fixtures';

const one = (id: string, effort?: 'hard' | 'good') => lift({ exerciseId: id, key: id, sessions: [sess(nov(5), [10, 10], bar(200), [8, 12], effort)] });

describe('"Most lifts felt hard" counts every lift of the week (R7 2)', () => {
  it('2 hard of 8 lifts, 6 untapped: no lighter week', () => {
    const lifts = [one('a', 'hard'), one('b', 'hard'), ...['c', 'd', 'e', 'f', 'g', 'h'].map((id) => one(id))];
    expect(deloadSignal(lifts, [nov(5)], [], NOW)).toBeNull();
  });
  it('5 hard of 8 lifts, 3 untapped: the lighter week', () => {
    const lifts = [...['a', 'b', 'c', 'd', 'e'].map((id) => one(id, 'hard')), ...['f', 'g', 'h'].map((id) => one(id))];
    expect(deloadSignal(lifts, [nov(5)], [], NOW)?.why).toBe('hard');
  });
  it('half hard is not most', () => {
    expect(deloadSignal([one('a', 'hard'), one('b', 'hard'), one('c'), one('d')], [nov(5)], [], NOW)).toBeNull();
  });
});

// (6) The plateau card names a weight only when every workout it covers was at that weight
// (the app's same-weight rule, the whole resistance).
describe('plateau names a weight only when the workouts agree (R7 6)', () => {
  it('flat over 3 workouts at different weights: no number', () => {
    const l = lift({ sessions: [sess(nov(10), [10, 10, 10], bar(200)), sess(nov(7), [9, 9, 9], bar(205)), sess(nov(4), [8, 8, 8], bar(210))] });
    expect(plateauOf(l, NOW)?.text).toBe('Barbell Back Squat has been stuck for 3 workouts.');
  });
  it('flat over 3 workouts at one weight: the weight', () => {
    const l = lift({ sessions: [sess(nov(10), [10, 9, 9], bar(200)), sess(nov(7), [10, 9, 9], bar(200)), sess(nov(4), [10, 10, 9], bar(200))] });
    expect(plateauOf(l, NOW)?.text).toBe('Barbell Back Squat has been stuck around 200 lb for 3 workouts.');
  });
});
