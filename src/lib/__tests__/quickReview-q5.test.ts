// PLAN Q5: Quick's review list, pure: the order (groups stay whole, the minutes never change), adding
// from the builder's pool without duplicates, the abs finisher's honesty rule, the gear filter keeping
// what still fits, and the lib's minutes after each change.
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { equipmentPreset } from '../../db/gyms';
import { GYM_TYPE_OF, presetEquipment } from '../intake/funnel';
import type { GymKit } from '../picker';
import { conceptMinutes, swapPool, type QuickInput, type QuickItem } from '../quick';
import { swapItem, sureGear } from '../quickDeck';
import { builderPool } from '../quickBuilder';
import { buildTarget } from '../quickTargets';
import { FINISHER_OFF, FINISHER_SETS, finisherIntact, NO_FINISHER, absFinisher, addItem, addable, applyGear, blockOf, canMove, gearChoices, gearKit, keepTop, leftOutLine, moveBy, withoutIds } from '../quickReview';

const kitOf = (place: 'full' | 'hotel' | 'home'): GymKit => ({ equipment: presetEquipment(place), dumbbellRange: equipmentPreset(GYM_TYPE_OF[place], 'lb').dumbbellRange });
const input = (gym: GymKit): QuickInput => ({ base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: 45, recent: [] });
const sameAs = QUICK_DEPS.data.sameAs;
const minutesOf = (items: QuickItem[]) => conceptMinutes({ items });

function chest(gym: GymKit): QuickItem[] {
  const b = buildTarget({ id: 'chest', builds: 'chest' }, input(gym), QUICK_DEPS);
  if (!b.ok) throw new Error('chest does not build');
  return b.concept.items;
}

const item = (id: string, group?: number): QuickItem => ({ id, slot: id, origin: id, name: id, pattern: null, sets: 3, reps: [8, 12], restSec: 60, why: '', ...(group !== undefined ? { group } : {}) });
const ids = (items: QuickItem[]) => items.map((it) => it.id);

describe('Q5 order: one step up or down, groups stay whole', () => {
  const list = [item('a'), item('b', 0), item('c', 0), item('d')];
  it('a single passes a whole superset', () => {
    expect(ids(moveBy(list, 0, 1))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(moveBy(list, 3, -1))).toEqual(['a', 'd', 'b', 'c']);
  });
  it('inside a superset the partners change place', () => {
    expect(ids(moveBy(list, 1, 1))).toEqual(['a', 'c', 'b', 'd']);
  });
  it('the superset edge moves the whole pair', () => {
    expect(ids(moveBy(list, 1, -1))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(moveBy(list, 2, 1))).toEqual(['a', 'd', 'b', 'c']);
  });
  it('the top cannot go up, the bottom cannot go down', () => {
    expect(canMove(list, 0, -1)).toBe(false);
    expect(canMove(list, 3, 1)).toBe(false);
    expect(canMove(list, 1, -1)).toBe(true);
    expect(ids(moveBy(list, 0, -1))).toEqual(ids(list));
    expect(blockOf(list, 2)).toEqual([1, 2]);
  });
  it('a real workout: every move keeps the minutes and the pairs together', () => {
    const items = chest({ ...kitOf('full') });
    const before = minutesOf(items);
    for (let i = 0; i < items.length; i++)
      for (const by of [-1, 1] as const) {
        const next = moveBy(items, i, by);
        expect(minutesOf(next)).toBe(before);
        expect(next).toHaveLength(items.length);
        for (const it of next) if (it.group !== undefined) expect(next.filter((x) => x.group === it.group).length).toBeGreaterThan(1);
      }
  });
  it('the card on top stays on top after a move, a finished deck stays finished', () => {
    const next = moveBy(list, 3, -1);
    expect(next[keepTop(list, 1, next)]!.id).toBe('b');
    expect(keepTop(list, 4, next)).toBe(4);
  });
});

describe('Q5 add: the builder pool, never a duplicate', () => {
  const gym = kitOf('full');
  const pool = builderPool(input(gym), QUICK_DEPS).cards;
  const items = chest(gym);
  it('offers only moves not in the list, each with sure gear and the pool prescription', () => {
    const offer = addable(pool, items, sameAs);
    expect(offer.length).toBeGreaterThan(0);
    for (const c of offer) {
      expect(items.some((it) => sameAs(it.id) === sameAs(c.item.id))).toBe(false);
      expect(sureGear(QUICK_DEPS.data, c.item.id, gym)).toBe(true);
    }
  });
  it('adds at the end with the pool sets and reps; adding it again does nothing; the minutes go up', () => {
    const card = addable(pool, items, sameAs)[0]!;
    const next = addItem(items, card, sameAs);
    expect(next).toHaveLength(items.length + 1);
    expect(next[next.length - 1]).toMatchObject({ id: card.item.id, sets: card.item.sets, restSec: card.item.restSec });
    expect(addItem(next, card, sameAs)).toHaveLength(next.length);
    expect(minutesOf(next)).toBeGreaterThan(minutesOf(items));
  });
});

describe('Q5 abs finisher: only from sure core moves', () => {
  it('a gym with two sure core moves gets two singles of 2 sets; the minutes go up; off takes them out', () => {
    const gym = kitOf('full');
    const pool = builderPool(input(gym), QUICK_DEPS).cards;
    // Back day: no core move of its own, so both sure core moves are free for the finisher.
    const b = buildTarget({ id: 'back', builds: 'back' }, input(gym), QUICK_DEPS);
    if (!b.ok) throw new Error('back does not build');
    const items = b.concept.items;
    const core = addable(pool, items, sameAs).filter((c) => c.item.pattern === 'core');
    const f = absFinisher(pool, items, sameAs);
    if (core.length < 2) return expect(f).toEqual({ ok: false, words: NO_FINISHER });
    expect(f.ok).toBe(true);
    if (!f.ok) return;
    expect(f.items).toHaveLength(2);
    for (const it of f.items) {
      expect(it.pattern).toBe('core');
      expect(it.sets).toBeLessThanOrEqual(FINISHER_SETS);
      expect(it.group).toBeUndefined();
    }
    const on = [...items, ...f.items];
    expect(minutesOf(on)).toBeGreaterThan(minutesOf(items));
    expect(f.adds).toBe(minutesOf(on) - minutesOf(items));
    expect(ids(withoutIds(on, ids(f.items)))).toEqual(ids(items));
  });
  it('a workout that already has one of the two sure core moves: the plain reason (never a single padded move)', () => {
    const pool = builderPool(input(kitOf('full')), QUICK_DEPS).cards;
    const core = pool.filter((c) => c.item.pattern === 'core');
    expect(core.length).toBeGreaterThanOrEqual(2);
    expect(absFinisher(pool, [core[0]!.item], sameAs)).toEqual(core.length > 2 ? expect.objectContaining({ ok: true }) : { ok: false, words: NO_FINISHER });
  });
  it('on, and one of its moves leaves the list: not intact any more (it turns off, the line says so)', () => {
    const list = [item('a'), item('crunch'), item('Sit-Up')];
    expect(finisherIntact(list, ['crunch', 'Sit-Up'])).toBe(true);
    expect(finisherIntact(list.filter((it) => it.id !== 'Sit-Up'), ['crunch', 'Sit-Up'])).toBe(false);
    expect(finisherIntact(list, [])).toBe(true);
    expect(FINISHER_OFF).toBe('Abs finisher off: it no longer fits this workout.');
  });
  it('today every target already holds a crunch: no finisher can be built for it (the switch is not shown)', () => {
    const gym = kitOf('full');
    const pool = builderPool(input(gym), QUICK_DEPS).cards;
    for (const t of ['chest', 'back', 'push', 'pull', 'legs'] as const) {
      const b = buildTarget({ id: t, builds: t }, input(gym), QUICK_DEPS);
      if (!b.ok || !b.concept.items.some((it) => it.pattern === 'core')) continue;
      expect(absFinisher(pool, b.concept.items, sameAs).ok, t).toBe(pool.filter((c) => c.item.pattern === 'core').length > 2);
    }
  });
  it('no sure core moves: the plain reason, nothing built', () => {
    const pool = builderPool(input(kitOf('full')), QUICK_DEPS).cards.filter((c) => c.item.pattern !== 'core');
    expect(absFinisher(pool, [], sameAs)).toEqual({ ok: false, words: NO_FINISHER });
  });
});

describe('Q5 gear filter: this workout only, kept moves stay when they fit', () => {
  const gym = kitOf('full');
  const items = chest(gym);
  const ctx = (kit: GymKit) => ({ data: QUICK_DEPS.data, gym: kit, ok: QUICK_DEPS.usable, profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name });
  const swapper = (kit: GymKit) => (it: QuickItem, list: readonly QuickItem[]) => {
    const o = swapPool(it, list, [it.id], ctx(kit))[0];
    return o ? swapItem(it, o.id, QUICK_DEPS.name(o.id), false) : null;
  };
  it('offers only gear this gym has, what the list uses', () => {
    const offer = gearChoices(items, QUICK_DEPS.data, gym, []);
    expect(offer.length).toBeGreaterThan(0);
    for (const e of offer) expect(gym.equipment).toContain(e);
    expect(gearKit(gym, [offer[0]!]).equipment).not.toContain(offer[0]);
    expect(gearKit(gym, []).equipment).toEqual(gym.equipment);
    // A switch never moves: what was turned off keeps its place, in the gym's own order.
    const after = gearChoices(items, QUICK_DEPS.data, gym, [offer[0]!]);
    expect(after).toContain(offer[0]);
    expect(after).toEqual(gym.equipment.filter((e) => after.includes(e)));
  });
  it('turning gear off: what is left all fits; undecided moves are swapped when they can be; kept ones that fit stay', () => {
    const offer = gearChoices(items, QUICK_DEPS.data, gym, []);
    for (const off of offer) {
      const kit = gearKit(gym, [off]);
      const index = 2;
      const r = applyGear(items, index, QUICK_DEPS.data, kit, swapper(kit));
      for (const it of r.items) expect(sureGear(QUICK_DEPS.data, it.id, kit), `${off}: ${it.id}`).toBe(true);
      // Kept moves (above the top card) that still fit are all there, in order.
      const keptFit = items.slice(0, index).filter((it) => sureGear(QUICK_DEPS.data, it.id, kit));
      expect(ids(r.items).filter((id) => keptFit.some((k) => k.id === id))).toEqual(ids(keptFit));
      const keptOut = items.slice(0, index).filter((it) => !sureGear(QUICK_DEPS.data, it.id, kit)).map((it) => it.name);
      for (const n of keptOut) expect(r.out).toContain(n);
      expect(r.index).toBeLessThanOrEqual(r.items.length);
    }
  });
  it('the left out line names them in plain words', () => {
    expect(leftOutLine([])).toBeNull();
    expect(leftOutLine(['Bench press'])).toBe('Bench press needs gear you turned off, so it is out.');
    expect(leftOutLine(['A', 'B', 'C'])).toBe('A, B and C need gear you turned off, so they are out.');
  });
});
