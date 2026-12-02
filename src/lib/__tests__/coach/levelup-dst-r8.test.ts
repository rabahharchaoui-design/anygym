// PLAN R8 (3): the week before last week is a calendar week (Monday 00:00 to Monday 00:00 local),
// never "168 hours back": a week with a clock change is 167 or 169 hours long. The zone is set here
// (New York: spring forward Sun 8 Mar 2026, fall back Sun 1 Nov 2026), never the machine's.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { weeklyLevelUp } from '../../coach';
import { bar, lift, sess } from './fixtures';

const ORIGINAL_TZ = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/New_York';
});
afterAll(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m - 1, d, h, min).getTime();
const hours = (from: number, to: number) => (to - from) / 3_600_000;
const reason = (sessions: ReturnType<typeof sess>[], now: number) => weeklyLevelUp([lift({ sessions })], [], now)?.earned[0]?.reason;

describe('the week before across a clock change (PLAN R8 3)', () => {
  it('spring forward: a workout late on the Sunday before that week is not counted in it', () => {
    // The week before is Mon 2 to Sun 8 Mar, 167 hours long; last week Mon 9 to Sun 15 Mar.
    expect(hours(at(3, 2, 0), at(3, 9, 0))).toBe(167);
    const now = at(3, 18, 12);
    const sessions = [
      sess(at(3, 12, 18), [12, 12, 12], bar(200)), // last week
      sess(at(3, 5, 18), [12, 12, 12], bar(200)), // the week before, at the top
      sess(at(3, 1, 23, 30), [12, 11, 10], bar(200)), // Sun 1 Mar 23:30, two weeks before: not the week before
    ];
    expect(reason(sessions, now)).toBe('+10 lb: you hit 3 × 12 two weeks in a row');
  });

  it('fall back: a workout just after midnight on the Monday that starts that week is counted in it', () => {
    // The week before is Mon 26 Oct to Sun 1 Nov, 169 hours long; last week Mon 2 to Sun 8 Nov.
    expect(hours(at(10, 26, 0), at(11, 2, 0))).toBe(169);
    const now = at(11, 11, 12);
    const sessions = [
      sess(at(11, 5, 18), [12, 12, 12], bar(200)), // last week
      sess(at(10, 26, 0, 30), [12, 12, 12], bar(200)), // Mon 26 Oct 00:30: the week before
    ];
    expect(reason(sessions, now)).toBe('+10 lb: you hit 3 × 12 two weeks in a row');
  });
});
