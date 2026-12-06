import { describe, expect, it } from 'vitest';
import { RECHECK_AFTER_MS, UNUSED_AFTER_MS, confirmIsOld, needsGymCheck } from '../gymCheck';

// PLAN G1 (docs/gym-check-g1.md): when switching to a gym asks "What does <gym> have?" first.
const DAY = 86_400_000;
const now = 1_800_000_000_000;
const gym = (equipmentCheckedAt?: number) => ({ id: 'gym-b', ...(equipmentCheckedAt !== undefined ? { equipmentCheckedAt } : {}) });

describe('needsGymCheck', () => {
  it('asks for a gym whose equipment was never confirmed (every gym that exists today)', () => {
    expect(needsGymCheck(gym(), 'gym-a', now)).toBe(true);
    expect(needsGymCheck(gym(), 'gym-a', now, now - DAY)).toBe(true);
  });

  it('never asks for the gym you are already at', () => {
    expect(needsGymCheck(gym(), 'gym-b', now)).toBe(false);
    expect(needsGymCheck(gym(now - 400 * DAY), 'gym-b', now)).toBe(false);
  });

  it('a gym made with + New gym (confirmed when made) switches in one tap', () => {
    expect(needsGymCheck(gym(now), 'gym-a', now)).toBe(false);
    expect(needsGymCheck(gym(now - 1), 'gym-a', now)).toBe(false);
  });

  it('a recent confirmation never asks, whatever the workouts', () => {
    expect(needsGymCheck(gym(now - 10 * DAY), 'gym-a', now)).toBe(false);
    expect(needsGymCheck(gym(now - 10 * DAY), 'gym-a', now, now - 300 * DAY)).toBe(false);
  });

  it('asks again 61 days after the confirmation when nobody trained there for 31 days', () => {
    expect(needsGymCheck(gym(now - 61 * DAY), 'gym-a', now, now - 31 * DAY)).toBe(true);
  });

  it('an old confirmation with a recent workout there does not ask', () => {
    expect(needsGymCheck(gym(now - 61 * DAY), 'gym-a', now, now - 5 * DAY)).toBe(false);
  });

  it('an old confirmation at a gym with no workouts asks (no workout counts as long ago)', () => {
    expect(needsGymCheck(gym(now - 61 * DAY), 'gym-a', now, undefined)).toBe(true);
  });

  it('clock edges: exactly on a limit does not ask, one millisecond past does', () => {
    const at60 = now - RECHECK_AFTER_MS;
    const at30 = now - UNUSED_AFTER_MS;
    expect(needsGymCheck(gym(at60), 'gym-a', now, at30 - 1)).toBe(false);
    expect(needsGymCheck(gym(at60 - 1), 'gym-a', now, at30 - 1)).toBe(true);
    expect(needsGymCheck(gym(at60 - 1), 'gym-a', now, at30)).toBe(false);
    expect(needsGymCheck(gym(at60 - 1), 'gym-a', now, at30 - 1)).toBe(true);
  });

  it('a confirmation stamped in the future (clock moved back) counts as recent', () => {
    expect(needsGymCheck(gym(now + 5 * DAY), 'gym-a', now)).toBe(false);
  });

  it('confirmIsOld says when the last workout is worth reading', () => {
    expect(confirmIsOld(gym(), now)).toBe(false);
    expect(confirmIsOld(gym(now - RECHECK_AFTER_MS), now)).toBe(false);
    expect(confirmIsOld(gym(now - RECHECK_AFTER_MS - 1), now)).toBe(true);
  });
});
