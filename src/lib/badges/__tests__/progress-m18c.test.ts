import { describe, expect, it } from 'vitest';
import { badgeProgress } from '../progress';
import type { WorkoutFact } from '../../streak';

const workout = (id: string, changes: Partial<WorkoutFact> = {}): WorkoutFact => ({ id, startedAt: 1000, endedAt: 2000, imported: false, workSets: 1, liftedLb: 100, ...changes });
describe('badge page progress', () => {
  it('counts only qualifying workouts and groups each tier family once', () => {
    const entries = badgeProgress([], [...Array.from({ length: 7 }, (_, i) => workout(String(i))), workout('import', { imported: true }), workout('warm', { workSets: 0 }), workout('active', { endedAt: undefined })], 3, 2000);
    expect(entries).toHaveLength(18); // 12 M18 entries and the 6 PLAN 5.3 badges
    expect(entries.find((e) => e.id === 'workouts-t1')?.progress).toBe('7 of 10 workouts');
    expect(entries.find((e) => e.id === 'lifted-t1')?.progress).toBe('700 of 1,000 lb');
  });
  it('shows the highest earned tier and progress toward the next', () => {
    const entries = badgeProgress([{ id: 'workouts-t1', earnedAt: 10, sessionId: 'a' }], Array.from({ length: 37 }, (_, i) => workout(String(i))), 3, 2000);
    expect(entries.find((e) => e.id === 'workouts-t1')).toMatchObject({ progress: '37 of 50 workouts', ladder: expect.any(Array) });
  });
});
