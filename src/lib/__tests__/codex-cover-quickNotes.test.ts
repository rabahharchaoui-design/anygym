import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import type { QuickItem } from '../quick';
import { detailRows, restWords, withNotes } from '../quickNotes';

const item = (id: string, name: string, extra: Partial<QuickItem> = {}): QuickItem => ({
  id, slot: id, origin: id, name, pattern: null, sets: 3, restSec: 90, why: 'stale', ...extra,
});

describe('Quick card notes and details', () => {
  it('formats zero, seconds, whole minutes and mixed rest durations', () => {
    expect([0, 45, 60, 150].map(restWords)).toEqual(['0 s', '45 s', '1 min', '2 min 30 s']);
  });

  it('describes a pair, a round and a lone move with the correct rest boundary', () => {
    const a = item('crunch', 'Crunch', { group: 0 });
    const b = item('plank', 'Plank', { group: 0 });
    const c = item('curl', 'Curl', { group: 0 });
    expect(detailRows(a, [a, b])).toEqual(['Done back to back with Plank', 'Rest 1 min 30 s after both']);
    expect(detailRows(a, [a, b, c])).toEqual(['One of 3 moves done in a round', 'Rest 1 min 30 s after each round']);
    expect(detailRows(a, [a])).toEqual(['Rest 1 min 30 s between sets']);
    expect(detailRows({ ...a, group: undefined, restSec: 0 }, [b])).toEqual([]);
  });

  it('refreshes notes after swaps, stand-ins and timed holds without mutating cards', () => {
    const cards = [
      item('crunch', 'Crunch', { seconds: 30 }),
      item('plank', 'Plank', { from: 'Crunch', close: true }),
      item('crunch', 'Crunch', { standsIn: { from: 'Sit up', reason: 'available here' } }),
    ];
    const result = withNotes(cards, QUICK_DEPS);
    expect(result.map((x) => x.fact)).toEqual(['hold-any', 'swap-close', 'standin-any']);
    expect(result[1]!.why).toContain('Crunch');
    expect(result[2]!.why).toBe('Instead of Sit up: available here');
    expect(cards.map((x) => x.why)).toEqual(['stale', 'stale', 'stale']);
    expect(withNotes([], QUICK_DEPS)).toEqual([]);
  });
});
