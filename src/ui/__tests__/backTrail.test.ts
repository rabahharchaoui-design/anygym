import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backTo, noteEntry, parentIsBelow, resetTrail } from '../backTrail';

// Open bug (Dec 11, SPEC 23.1): Back to a parent steps back in history when the parent is the entry below.
describe('backTrail', () => {
  beforeEach(() => resetTrail());

  it('steps back one entry when the entry below is the parent', () => {
    noteEntry('/settings', { idx: 1 });
    noteEntry('/settings/gyms', { idx: 2 });
    expect(parentIsBelow('/settings', { idx: 2 })).toBe(true);
    const go = vi.fn();
    vi.stubGlobal('history', { state: { idx: 2 } });
    backTo(go, '/settings');
    expect(go).toHaveBeenCalledWith(-1, { kind: 'pop' });
    vi.unstubAllGlobals();
  });

  it('opens the parent on a deep link or reload (nothing known below)', () => {
    noteEntry('/settings/gyms', { idx: 0 });
    expect(parentIsBelow('/settings', { idx: 0 })).toBe(false);
    resetTrail();
    noteEntry('/settings/gyms', { idx: 4 });
    const go = vi.fn();
    vi.stubGlobal('history', { state: { idx: 4 } });
    backTo(go, '/settings', 'none');
    expect(go).toHaveBeenCalledWith('/settings', { kind: 'none' });
    vi.unstubAllGlobals();
  });

  it('opens the parent when the entry below is another screen', () => {
    noteEntry('/', { idx: 0 });
    noteEntry('/settings/gyms', { idx: 1 });
    expect(parentIsBelow('/settings', { idx: 1 })).toBe(false);
  });

  it('a replaced entry keeps the newest path for its number', () => {
    noteEntry('/settings/badges', { idx: 1 });
    noteEntry('/settings', { idx: 1 });
    noteEntry('/settings/gyms', { idx: 2 });
    expect(parentIsBelow('/settings', { idx: 2 })).toBe(true);
  });

  it('no router number: never steps back', () => {
    noteEntry('/settings', null);
    expect(parentIsBelow('/settings', null)).toBe(false);
  });
});
