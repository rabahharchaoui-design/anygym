// PLAN 5.3: the six run and gym badges' rules at their boundaries (G's decisions, Dec 16).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { badgeName, earnedBy, finishBadges, type BadgeFacts } from '..';
import { gymBadgesEarned, hotelHero, ironWeek, twoPlateSet, type GymFact, type PlanWeek, type PlateSet } from '../gymRules';
import { runBadgesEarned, RUN_BADGE_METERS } from '../runRules';
import { badgeProgress } from '../progress';
import { HALF_MARATHON_M } from '../../run/records';

const ORIGINAL_TZ = process.env.TZ;
beforeEach(() => {
  process.env.TZ = 'Europe/Paris';
});
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

const MIN = 60_000;
let k = 0;
/** A counted workout on 2026-month-day at 18:00. Dec 2026: Mon 14 to Sun 20. */
function at(m: number, d: number, extra: Partial<GymFact> = {}): GymFact {
  const startedAt = new Date(2026, m - 1, d, 18, 0).getTime();
  return { id: `w${++k}`, startedAt, endedAt: startedAt + 50 * MIN, imported: false, workSets: 10, liftedLb: 100, ...extra };
}
const facts = (workouts: GymFact[]): BadgeFacts => ({ workout: workouts[workouts.length - 1]!, workouts, runs: [], prs: 0, goal: 3 });
/** Every badge the last workout earns: the M18 rules (earnedBy) and the gym rules (gymBadgesEarned), as db/finishEarned.ts awards them. */
const earned = (workouts: GymFact[], plan?: PlanWeek): string[] => [...earnedBy(facts(workouts)), ...gymBadgesEarned(workouts[workouts.length - 1]!, workouts, plan)];

describe('5K, 10K, half marathon (a measured run)', () => {
  const run = (distanceM: number, more: Partial<Parameters<typeof runBadgesEarned>[0]> = {}) => runBadgesEarned({ measured: true, withheld: false, distanceM, ...more });
  it('4.99 km earns nothing; 5.00 km earns 5K', () => {
    expect(run(4_990)).toEqual([]);
    expect(run(4_999.999)).toEqual([]);
    expect(run(5_000)).toEqual(['5k']);
  });
  it('10.000 km earns 5K and 10K; 21.0975 km all three, a step short of it not the half', () => {
    expect(run(9_999.9)).toEqual(['5k']);
    expect(run(10_000)).toEqual(['5k', '10k']);
    expect(run(21_097.4)).toEqual(['5k', '10k']);
    expect(run(21_097.5)).toEqual(['5k', '10k', 'half-marathon']);
  });
  it('the half is the same 21.0975 km as the run records', () => {
    expect(RUN_BADGE_METERS.find(([id]) => id === 'half-marathon')![1]).toBe(HALF_MARATHON_M);
  });
  it('never from a run not measured, withheld or imported', () => {
    expect(run(12_000, { measured: false })).toEqual([]);
    expect(run(12_000, { withheld: true })).toEqual([]);
    expect(run(12_000, { imported: true })).toEqual([]);
    expect(run(Number.NaN)).toEqual([]);
  });
  it('a workout never earns a run badge', () => {
    expect(earned([at(12, 14, { liftedLb: 99_999 })])).not.toContain('5k');
  });
});

describe('hotel-hero (a gym made from the Hotel gym preset)', () => {
  it('a counted workout at a hotel preset gym earns it', () => {
    expect(earned([at(12, 14, { hotel: true })])).toContain('hotel-hero');
  });
  it('a gym merely named "Hotel" is not a hotel gym: only the stored preset counts (db test covers the name)', () => {
    expect(earned([at(12, 14)])).not.toContain('hotel-hero');
  });
  it('a hotel workout that does not count earns nothing', () => {
    expect(hotelHero(at(12, 14, { hotel: true, workSets: 0 }))).toBe(false);
    expect(hotelHero(at(12, 14, { hotel: true, endedAt: undefined }))).toBe(false);
    expect(hotelHero(at(12, 14, { hotel: true, imported: true }))).toBe(false);
  });
});

describe('plate-master (two plates on a barbell)', () => {
  const set = (total: number, more: Partial<PlateSet> = {}, unit: 'lb' | 'kg' = 'lb'): PlateSet => ({ kind: 'work', uncertain: false, load: { kind: 'barbell', unit, total, barId: 'olympic' }, catalogLoad: 'barbell', catalogBar: undefined, ...more });
  it('224.9 lb is not it; 225 lb at a lb gym is', () => {
    expect(twoPlateSet(set(224.9), 'lb')).toBe(false);
    expect(twoPlateSet(set(225), 'lb')).toBe(true);
    expect(twoPlateSet(set(315), 'lb')).toBe(true);
  });
  it('100 kg at a kg gym is it; 99.5 kg is not', () => {
    expect(twoPlateSet(set(100, {}, 'kg'), 'kg')).toBe(true);
    expect(twoPlateSet(set(99.5, {}, 'kg'), 'kg')).toBe(false);
  });
  it('a set logged in the other unit is compared in the gym unit (lib/load)', () => {
    // 102.0582 kg is 225.00 lb; 100 kg is only 220.5 lb at a lb gym.
    expect(twoPlateSet(set(102.06, {}, 'kg'), 'lb')).toBe(true);
    expect(twoPlateSet(set(100, {}, 'kg'), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, {}, 'lb'), 'kg')).toBe(true);
  });
  it('never a warm up or an unsure set', () => {
    expect(twoPlateSet(set(225, { kind: 'warmup' }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { uncertain: true }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { kind: 'drop' }), 'lb')).toBe(true);
  });
  it('never a machine at 225, dumbbells, a Smith machine or a bar the app could not tell', () => {
    expect(twoPlateSet(set(225, { load: { kind: 'plate_machine', unit: 'lb', total: 225 }, catalogLoad: 'plate_machine' }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { load: { kind: 'stack', unit: 'lb', total: 225 }, catalogLoad: 'stack' }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { load: { kind: 'dumbbell_each', unit: 'lb', total: 230 }, catalogLoad: 'dumbbell_each' }), 'lb')).toBe(false);
    // A barbell load on an exercise the catalog does not call a barbell lift (the user's own answer).
    expect(twoPlateSet(set(225, { catalogLoad: 'unknown' }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { catalogLoad: undefined }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { catalogBar: 'smith' }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { load: { kind: 'barbell', unit: 'lb', total: 225, barId: 'smith' } }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { load: { kind: 'barbell', unit: 'lb', total: 225, legacyBarUnresolved: true } }), 'lb')).toBe(false);
    expect(twoPlateSet(set(225, { load: undefined }), 'lb')).toBe(false);
  });
  it('earnedBy reads the workout fact', () => {
    expect(earned([at(12, 14, { twoPlates: true })])).toContain('plate-master');
    expect(earned([at(12, 14, { twoPlates: true, workSets: 0 })])).not.toContain('plate-master');
  });
});

describe('iron-week (every planned day of the active plan in one Monday to Sunday week)', () => {
  const plan = { daysPerWeek: 3, days: 3 };
  it('the plan day that completes the week earns it; the days before do not', () => {
    const a = at(12, 14, { planDay: 0 });
    const b = at(12, 16, { planDay: 1 });
    const c = at(12, 18, { planDay: 2 });
    expect(earned([a, b], plan)).not.toContain('iron-week');
    expect(earned([a, b, c], plan)).toContain('iron-week');
  });
  it('a Quick workout in a plan week does not stand in for a plan day, and never earns it itself', () => {
    const a = at(12, 14, { planDay: 0 });
    const b = at(12, 16, { planDay: 1 });
    const quick = at(12, 18);
    expect(earned([a, b, quick], plan)).not.toContain('iron-week');
    // The count reaches the goal, so week-complete is earned: the two differ exactly here.
    expect(earned([a, b, quick], plan)).toContain('week-complete');
    const c = at(12, 19, { planDay: 2 });
    expect(earned([a, b, quick, c], plan)).toContain('iron-week');
    expect(ironWeek(at(12, 20), [a, b, c], plan)).toBe(false);
  });
  it('the same day twice is not every day', () => {
    expect(earned([at(12, 14, { planDay: 0 }), at(12, 15, { planDay: 0 }), at(12, 16, { planDay: 1 })], plan)).not.toContain('iron-week');
  });
  it('Monday to Sunday: a plan day on the Sunday before does not count', () => {
    const sunday = at(12, 13, { planDay: 0 });
    expect(earned([sunday, at(12, 15, { planDay: 1 }), at(12, 17, { planDay: 2 })], plan)).not.toContain('iron-week');
  });
  it('only with an active plan of 3 days a week or more', () => {
    const two = [at(12, 14, { planDay: 0 }), at(12, 16, { planDay: 1 })];
    expect(earned(two, { daysPerWeek: 2, days: 2 })).not.toContain('iron-week');
    expect(earned([...two, at(12, 18, { planDay: 2 })])).not.toContain('iron-week');
  });
  it('a plan with more days than its days a week: that many different days', () => {
    const rot = { daysPerWeek: 3, days: 4 };
    expect(earned([at(12, 14, { planDay: 0 }), at(12, 16, { planDay: 1 }), at(12, 18, { planDay: 3 })], rot)).toContain('iron-week');
    expect(earned([at(12, 14, { planDay: 0 }), at(12, 16, { planDay: 1 }), at(12, 18, { planDay: 1 })], rot)).not.toContain('iron-week');
  });
  it('workouts that do not count are not plan days done', () => {
    expect(earned([at(12, 14, { planDay: 0, workSets: 0 }), at(12, 16, { planDay: 1 }), at(12, 18, { planDay: 2 })], plan)).not.toContain('iron-week');
  });
});

describe('the trophy case and the finish screen', () => {
  it('each of the six has a name and a plain how to earn it line', () => {
    const entries = badgeProgress([], [], 3, 0);
    const line = (id: string) => entries.find((e) => e.id === id)?.progress;
    expect(line('5k')).toBe('Run 5 km in one run');
    expect(line('10k')).toBe('Run 10 km in one run');
    expect(line('half-marathon')).toBe('Run a half marathon, 21.1 km');
    expect(line('hotel-hero')).toBe('Work out at a gym you added as a Hotel gym');
    expect(line('iron-week')).toBe('Do every day of your plan (3 days a week or more) in one week');
    expect(line('plate-master')).toBe('Lift 225 lb (100 kg) on a barbell');
    expect(['5k', '10k', 'half-marathon', 'hotel-hero', 'iron-week', 'plate-master'].map((id) => badgeName(id as never))).toEqual(['5K', '10K', 'Half marathon', 'Hotel hero', 'Iron week', 'Plate master']);
  });
  it('a half marathon run shows its three badges on the summary (at most 3)', () => {
    expect(finishBadges(['5k', '10k', 'half-marathon'])).toEqual({ shown: ['5k', '10k', 'half-marathon'], more: 0 });
  });
});
