// PLAN M18b: the badge words beside the art, and which badges the finish screen shows.
import { describe, expect, it } from 'vitest';
import { BADGE_IDS, badgeArt, badgeLabel, badgeName, finishBadges, tierText } from '..';

describe('badge words', () => {
  it('every M18 badge has a name; streaks are weeks', () => {
    for (const id of BADGE_IDS) expect(badgeName(id).length).toBeGreaterThan(0);
    expect(badgeName('streak-7')).toBe('7 week streak');
    expect(badgeName('first-workout')).toBe('First workout');
  });
  it('tier text beside the badge, the numbers of the catalog', () => {
    expect(tierText('workouts-t1')).toEqual({ value: '10', unit: 'workouts' });
    expect(tierText('workouts-t3')).toEqual({ value: '100', unit: 'workouts' });
    expect(tierText('lifted-t1')).toEqual({ value: '1k', unit: 'lb' });
    expect(tierText('lifted-t2')).toEqual({ value: '10k', unit: 'lb' });
    expect(tierText('lifted-t3')).toEqual({ value: '100k', unit: 'lb' });
    expect(tierText('comeback')).toBeNull();
    expect(badgeLabel('lifted-t2')).toBe('Lifted 10k lb');
    expect(badgeLabel('new-pr')).toBe('New PR');
  });
  it('the 512 file of the art slug', () => {
    expect(badgeArt('new-city')).toBe('badges/badge-new-city.png');
  });
});

describe('finishBadges', () => {
  it('one per tiered family, the highest tier; singles first in catalog order', () => {
    expect(finishBadges(['lifted-t1', 'lifted-t2', 'first-workout'])).toEqual({ shown: ['first-workout', 'lifted-t2'], more: 0 });
    expect(finishBadges(['workouts-t1', 'workouts-t2', 'workouts-t3', 'lifted-t3'])).toEqual({ shown: ['workouts-t3', 'lifted-t3'], more: 0 });
  });
  it('at most 3, then +N more', () => {
    expect(finishBadges(['first-workout', 'early-bird', 'lifted-t1', 'new-pr', 'comeback'])).toEqual({ shown: ['first-workout', 'new-pr', 'early-bird'], more: 2 });
  });
  it('nothing earned: nothing shown', () => {
    expect(finishBadges([])).toEqual({ shown: [], more: 0 });
  });
});
