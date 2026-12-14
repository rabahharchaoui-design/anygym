import { describe, expect, it } from 'vitest';
import type { PlanPart, QuickItem } from '../quick';
import { dropItem } from '../quickDeck';
import { moveBy } from '../quickReview';
import { restoreItem, undropSlot, unremove } from '../quickRestore';

// Open bug (Dec 12): Undo of a Remove puts back only the removed move, at its place, as it was, and
// keeps every change made since.

const it_ = (id: string, more: Partial<QuickItem> = {}): QuickItem => ({ id, slot: id, origin: id, name: id.toUpperCase(), pattern: null, sets: 3, reps: 10, restSec: 90, why: '', ...more });
const ids = (list: readonly QuickItem[]) => list.map((x) => x.id);
const groups = (list: readonly QuickItem[]) => list.map((x) => x.group ?? '-');

describe('restoreItem', () => {
  it('puts a single back at its place and keeps a later swap', () => {
    const before = [it_('a'), it_('b'), it_('c')];
    const now = dropItem(before, 0).map((x) => (x.slot === 'b' ? { ...x, id: 'b2', name: 'B2' } : x));
    const r = restoreItem(before, 0, now);
    expect(ids(r.items)).toEqual(['a', 'b2', 'c']);
    expect(r.at).toBe(0);
    expect(r.items[0]).toEqual(before[0]);
  });

  it('goes after the move that came before it, after a reorder', () => {
    const before = [it_('a'), it_('b'), it_('c'), it_('d')];
    const now = moveBy(dropItem(before, 2), 1, -1); // c removed: [a, b, d], then b up: [b, a, d]
    expect(ids(now)).toEqual(['b', 'a', 'd']);
    expect(ids(restoreItem(before, 2, now).items)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('a first move with nothing before it goes before the move after it', () => {
    const before = [it_('a'), it_('b')];
    const now = [it_('x'), it_('b')];
    expect(ids(restoreItem(before, 0, now).items)).toEqual(['x', 'a', 'b']);
  });

  it('a pair takes its partner back (left a single by the Remove), its sets as they were', () => {
    const before = [it_('a', { group: 0, sets: 4 }), it_('b', { group: 0, sets: 4 }), it_('c')];
    const now = dropItem(before, 1);
    expect(groups(now)).toEqual(['-', '-']);
    const r = restoreItem(before, 1, now);
    expect(ids(r.items)).toEqual(['a', 'b', 'c']);
    expect(groups(r.items)).toEqual([0, 0, '-']);
    expect(r.items[1]).toEqual(before[1]);
    expect(r.at).toBe(1);
  });

  it('keeps the partner swapped since, as the partner', () => {
    const before = [it_('c'), it_('a', { group: 0 }), it_('b', { group: 0 })];
    const now = dropItem(before, 2).map((x) => (x.slot === 'a' ? { ...x, id: 'a2' } : x));
    const r = restoreItem(before, 2, now);
    expect(ids(r.items)).toEqual(['c', 'a2', 'b']);
    expect(groups(r.items)).toEqual(['-', 0, 0]);
  });

  it('a circuit that joined another leaves it again with its own rounds and rest', () => {
    const before = [it_('a', { group: 0, sets: 3, restSec: 60 }), it_('b', { group: 0, sets: 3, restSec: 60 }), it_('c', { group: 0, sets: 3, restSec: 60 }), it_('d', { group: 1, sets: 2, restSec: 30 }), it_('e', { group: 1, sets: 2, restSec: 30 }), it_('f', { group: 1, sets: 2, restSec: 30 })];
    const now = dropItem(before, 0);
    expect(new Set(now.map((x) => x.group)).size).toBe(1);
    const r = restoreItem(before, 0, now);
    expect(r.items).toEqual(before);
  });

  it('a circuit that joined the one before it leaves it again from its end', () => {
    const before = [it_('d', { group: 0, sets: 2, restSec: 30 }), it_('e', { group: 0, sets: 2, restSec: 30 }), it_('f', { group: 0, sets: 2, restSec: 30 }), it_('a', { group: 1 }), it_('b', { group: 1 }), it_('c', { group: 1 })];
    const now = dropItem(before, 5);
    expect(new Set(now.map((x) => x.group)).size).toBe(1);
    expect(restoreItem(before, 5, now).items).toEqual(before);
  });

  it('a later Remove of its partner too: it comes back as a single', () => {
    const before = [it_('a', { group: 0 }), it_('b', { group: 0 }), it_('c')];
    const now = dropItem(dropItem(before, 0), 0);
    const r = restoreItem(before, 0, now);
    expect(ids(r.items)).toEqual(['a', 'c']);
    expect(r.items[0]!.group).toBeUndefined();
  });

  it('keeps an added move and leaves an exercise already back as it is', () => {
    const before = [it_('a'), it_('b')];
    const now = [...dropItem(before, 1), it_('z')];
    expect(ids(restoreItem(before, 1, now).items)).toEqual(['a', 'b', 'z']);
    expect(ids(restoreItem(before, 1, before).items)).toEqual(['a', 'b']);
  });
});

describe('undropSlot and unremove', () => {
  const part = (trim: PlanPart['trim']): PlanPart => ({ planId: 'p', dayIndex: 0, weekIndex: 0, day: {} as PlanPart['day'], trim });
  it('takes back only the slot the Remove dropped', () => {
    expect(undropSlot(part({ drop: ['x', 'y'], sets: {} }), 'y', part({ drop: ['x'], sets: {} })).trim).toEqual({ drop: ['x'], sets: {} });
    expect(undropSlot(part({ drop: ['y'], sets: {} }), 'y', part(null)).trim).toBeNull();
    expect(undropSlot(part({ drop: ['y', 'z'], sets: {} }), 'y', part(null)).trim).toEqual({ drop: ['z'], sets: {} });
  });
  it('removes one origin from removed', () => {
    expect(unremove(['a', 'b', 'a'], 'a')).toEqual(['a', 'b']);
    expect(unremove(['b'], 'a')).toEqual(['b']);
  });
});
