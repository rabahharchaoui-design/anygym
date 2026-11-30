// PLAN R7 (2), (6): recovery cards speak only for what the log shows.
// (2) "Most lifts felt hard" needs most of ALL last week's lifts; a lift with no effort tap is not hard.
import { describe, expect, it } from 'vitest';
import { deloadSignal } from '../../coach';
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
