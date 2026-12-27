// PLAN POL1: the scroll memory keyed by route (lib/scrollMemory.ts).
import { afterEach, describe, expect, it } from 'vitest';
import { arrivalRestores, clearSpots, firstVisible, forgetSpot, recallSpot, rememberSpot, resolveTop } from '../scrollMemory';

afterEach(() => clearSpots());

describe('scroll memory by route', () => {
  it('keeps one place per route, never another route\'s', () => {
    rememberSpot('/history', { top: 400, anchor: { key: '/history/a', offset: 12 } });
    rememberSpot('/history/a', { top: 80, anchor: null });
    expect(recallSpot('/history')).toEqual({ top: 400, anchor: { key: '/history/a', offset: 12 } });
    expect(recallSpot('/history/a')?.top).toBe(80);
    expect(recallSpot('/history/b')).toBeNull();
    expect(recallSpot('/plans')).toBeNull();
  });

  it('a later place replaces the earlier one; forget and clear (a restore, an import) drop them', () => {
    rememberSpot('/plans', { top: 10, anchor: null });
    rememberSpot('/plans', { top: 30, anchor: null });
    expect(recallSpot('/plans')?.top).toBe(30);
    forgetSpot('/plans');
    expect(recallSpot('/plans')).toBeNull();
    rememberSpot('/settings', { top: 5, anchor: null });
    rememberSpot('/history', { top: 5, anchor: null });
    clearSpots();
    expect(recallSpot('/settings')).toBeNull();
    expect(recallSpot('/history')).toBeNull();
  });

  it('keeps at most 60 routes, the least recently left going first', () => {
    for (let i = 0; i < 61; i++) rememberSpot(`/history/${i}`, { top: i + 1, anchor: null });
    expect(recallSpot('/history/0')).toBeNull();
    expect(recallSpot('/history/1')?.top).toBe(2);
    expect(recallSpot('/history/60')?.top).toBe(61);
  });
});

describe('when arriving restores', () => {
  it('Back and a tab switch restore; a push, an expand and a fade start at the top', () => {
    expect(arrivalRestores('pop', 1, 0)).toBe(true);
    expect(arrivalRestores('tab', 0, 0)).toBe(true);
    expect(arrivalRestores('tab', 1, 0)).toBe(true);
    expect(arrivalRestores('push', 0, 1)).toBe(false);
    expect(arrivalRestores('expand', 0, 1)).toBe(false);
    expect(arrivalRestores('fade', 1, 1)).toBe(false);
  });

  it('a move that did not say how restores only when it went shallower (an edge swipe back)', () => {
    expect(arrivalRestores('none', 2, 1)).toBe(true);
    expect(arrivalRestores('none', 1, 1)).toBe(false);
    expect(arrivalRestores('none', 0, 1)).toBe(false);
  });

  it('the app\'s first screen never restores', () => {
    expect(arrivalRestores('pop', null, 0)).toBe(false);
    expect(arrivalRestores('tab', null, 0)).toBe(false);
  });
});

describe('where to scroll to', () => {
  it('the kept row in its old spot when it is still there (rows added above it)', () => {
    const spot = { top: 500, anchor: { key: 'r7', offset: 20 } };
    expect(resolveTop(spot, 600, 5000)).toEqual({ top: 580, reached: true });
  });

  it('the kept offset when the row is gone, clamped to the page', () => {
    const spot = { top: 500, anchor: { key: 'r7', offset: 20 } };
    expect(resolveTop(spot, null, 5000)).toEqual({ top: 500, reached: true });
    expect(resolveTop(spot, null, 300)).toEqual({ top: 300, reached: false });
  });

  it('never above the top, never past a page that has no room', () => {
    expect(resolveTop({ top: 0, anchor: { key: 'a', offset: 40 } }, 10, 900).top).toBe(0);
    expect(resolveTop({ top: 200, anchor: null }, null, -5)).toEqual({ top: 0, reached: false });
  });

  it('the first visible row by binary search', () => {
    const bottoms = [50, 100, 150, 200, 250];
    expect(firstVisible((i) => bottoms[i]!, bottoms.length, 120)).toBe(2);
    expect(firstVisible((i) => bottoms[i]!, bottoms.length, 0)).toBe(0);
    expect(firstVisible((i) => bottoms[i]!, bottoms.length, 300)).toBe(-1);
    expect(firstVisible(() => 0, 0, 0)).toBe(-1);
  });
});

describe('a restore or an import', () => {
  it('forgets every kept place (db/warmLive dropWarmLive, called by both)', async () => {
    const { dropWarmLive } = await import('../../db/warmLive');
    rememberSpot('/history', { top: 700, anchor: null });
    rememberSpot('workout/s1', { top: 90, anchor: { key: 'bench', offset: 0 } });
    dropWarmLive();
    expect(recallSpot('/history')).toBeNull();
    expect(recallSpot('workout/s1')).toBeNull();
  });
});
