import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeProgress } from '../progress';
import { LIFTED_TIERS, WORKOUT_TIERS } from '../catalog';
import type { EarnedBadge } from '../award';
import type { WorkoutFact } from '../../streak';

// PLAN M18c: the numbers on the Badges page come only from badgeProgress (the screen does no arithmetic).
const DAY = 86_400_000;
const NOW = new Date(2026, 5, 17, 12).getTime(); // a Wednesday noon, local
const workout = (id: string, startedAt: number, liftedLb = 100): WorkoutFact => ({ id, startedAt, endedAt: startedAt + 1000, imported: false, workSets: 1, liftedLb });
const earned = (id: EarnedBadge['id']): EarnedBadge => ({ id, earnedAt: NOW, sessionId: 's' });
const find = (entries: ReturnType<typeof badgeProgress>, id: string) => entries.find((e) => e.id === id);

describe('badgeProgress (Badges page)', () => {
  it('streak progress counts weeks in a row at the weekly goal, capped at the target', () => {
    const weeks = [0, 1, 2].map((k) => workout(`w${k}`, NOW - k * 7 * DAY - 3_600_000));
    const entries = badgeProgress([], weeks, 1, NOW);
    expect(find(entries, 'streak-3')?.progress).toBe('3 of 3 weeks');
    expect(find(entries, 'streak-7')?.progress).toBe('3 of 7 weeks');
    expect(find(entries, 'streak-30')?.progress).toBe('3 of 30 weeks');
  });
  it('a streak with no workouts is 0 of its target', () => {
    expect(find(badgeProgress([], [], 3, NOW), 'streak-3')?.progress).toBe('0 of 3 weeks');
  });
  it('week-complete shows this week toward the goal and never passes it', () => {
    const two = [workout('a', NOW - 3_600_000), workout('b', NOW - 7_200_000)];
    expect(find(badgeProgress([], two, 3, NOW), 'week-complete')?.progress).toBe('2 of 3 workouts this week');
    const five = Array.from({ length: 5 }, (_, i) => workout(`c${i}`, NOW - (i + 1) * 60_000));
    expect(find(badgeProgress([], five, 3, NOW), 'week-complete')?.progress).toBe('3 of 3 workouts this week');
  });
  it('a locked single badge shows its hint and no earned date; an earned one keeps its record', () => {
    const locked = find(badgeProgress([], [], 3, NOW), 'new-pr');
    expect(locked).toEqual({ id: 'new-pr', earned: undefined, progress: 'Set a new personal record' });
    const record = earned('new-pr');
    expect(find(badgeProgress([record], [], 3, NOW), 'new-pr')?.earned).toBe(record);
  });
  it('says "All tiers earned" for the workouts family and the lifted family, showing the top tier', () => {
    const owned = [...WORKOUT_TIERS, ...LIFTED_TIERS].map((t) => earned(t.id));
    const entries = badgeProgress(owned, [], 3, NOW);
    expect(find(entries, 'workouts-t3')).toMatchObject({ progress: 'All tiers earned', ladder: WORKOUT_TIERS });
    expect(find(entries, 'lifted-t3')).toMatchObject({ progress: 'All tiers earned', ladder: LIFTED_TIERS });
    expect(find(entries, 'workouts-t1')).toBeUndefined();
    expect(find(entries, 'lifted-t1')).toBeUndefined();
  });
  it('a family with one tier earned points at the next tier', () => {
    const entries = badgeProgress([earned('lifted-t1')], [workout('a', NOW - 1000, 2500)], 3, NOW);
    expect(find(entries, 'lifted-t1')).toMatchObject({ progress: '2,500 of 10,000 lb' });
  });
  it('lists exactly the 12 M18 badges: 10 singles and one entry per tier family, no run or gym badges', () => {
    const entries = badgeProgress([], [], 3, NOW);
    expect(entries.map((e) => e.id)).toEqual(['first-workout', 'streak-3', 'streak-7', 'streak-30', 'week-complete', 'new-pr', 'early-bird', 'night-owl', 'new-city', 'comeback', 'workouts-t1', 'lifted-t1']);
    const manifest = JSON.parse(readFileSync(new URL('../../../../public/art-manifest.json', import.meta.url), 'utf8')) as { sets: { m18: string[]; future_run_and_gym: string[] } };
    for (const e of entries) expect(manifest.sets.m18).toContain(e.id);
    for (const future of manifest.sets.future_run_and_gym) expect(entries.map((e) => e.id)).not.toContain(future);
  });
});
