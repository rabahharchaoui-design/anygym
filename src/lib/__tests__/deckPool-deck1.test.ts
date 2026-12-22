// PLAN DECK1 (B, C, E): the decks' deeper pool, its order, the second pass and the no repeat rule, and
// the proof that plans and quick builds are byte identical with the deck candidates set.
import { afterEach, describe, expect, it } from 'vitest';
import { QUICK_DEPS, deckPrimaryOf } from '../../data/quick';
import { DECK_SWAP_DATA, SWAP_DATA } from '../../data/patterns';
import { setDeckCandidates } from '../../data/candidateGate';
import { generate } from '../../data/generator';
import { equipmentPreset } from '../../db/gyms';
import { GYM_TYPE_OF, presetEquipment } from '../intake/funnel';
import type { GymKit } from '../picker';
import { swapPool, type QuickItem } from '../quick';
import { buildTarget } from '../quickTargets';
import type { TrainTargetId } from '../quickCards';
import { DECK_NEAR, againPool, deckPool, skip, slotOptions, type DeckContext } from '../deckPool';
import { FALLBACK } from '../generatorRules';
import { PATTERNS, patternOf, type Pattern } from '../swap';
import { setUsableCandidates } from './deckCandidatesFixture';

const FULL: GymKit = { equipment: presetEquipment('full'), dumbbellRange: equipmentPreset(GYM_TYPE_OF.full, 'lb').dumbbellRange };
const HOTEL: GymKit = { equipment: presetEquipment('hotel'), dumbbellRange: equipmentPreset(GYM_TYPE_OF.hotel, 'lb').dumbbellRange };
const ctxOf = (gym: GymKit, never: readonly string[] = []): DeckContext => ({ data: DECK_SWAP_DATA, gym, ok: (id) => !never.includes(id), profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name, primaryOf: deckPrimaryOf });
const pullDay = (gym: GymKit) => {
  const r = buildTarget({ id: 'pull', builds: 'pull' }, { base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: 60, recent: [] }, QUICK_DEPS);
  if (!r.ok) throw new Error('no pull day');
  return r.concept.items;
};
const slotOf = (items: readonly QuickItem[], pattern: Pattern) => items.findIndex((it) => patternOf(SWAP_DATA, it.slot) === pattern);

afterEach(() => setDeckCandidates([]));

describe('DECK1 (B): the deeper pool', () => {
  it("today's pool comes first, unchanged and in its order", () => {
    const items = pullDay(FULL);
    for (const at of items.keys()) {
      const today = swapPool(items[at]!, items, [items[at]!.id], { ...ctxOf(FULL), data: SWAP_DATA });
      const deck = deckPool(items[at]!, items, [items[at]!.id], { ...ctxOf(FULL), data: SWAP_DATA });
      expect(deck.slice(0, today.length)).toEqual(today);
    }
  });
  it('every move DECK1 adds trains one of the slot primary muscles as its own primary, and no move twice or from another slot', async () => {
    await setUsableCandidates();
    const items = pullDay(FULL);
    for (const at of items.keys()) {
      const item = items[at]!;
      const today = new Set(swapPool(item, items, [item.id], ctxOf(FULL)).map((o) => o.id));
      const deck = deckPool(item, items, [item.id], ctxOf(FULL));
      const slotP = deckPrimaryOf(item.slot);
      for (const o of deck) if (!today.has(o.id)) expect(deckPrimaryOf(o.id).some((m) => slotP.includes(m)), `${item.name} -> ${o.id}`).toBe(true);
      const names = deck.map((o) => QUICK_DEPS.name(o.id));
      expect(new Set(names).size).toBe(names.length);
      const others = new Set(items.filter((x) => x !== item).map((x) => x.id));
      for (const o of deck) expect(others.has(o.id), o.id).toBe(false);
      expect(deck.some((o) => o.id === item.id)).toBe(false);
    }
  });
  it('pull day at a full gym: the row, biceps and rear delt slots are deeper than before', async () => {
    const items = pullDay(FULL);
    const before = (p: Pattern) => swapPool(items[slotOf(items, p)]!, items, [items[slotOf(items, p)]!.id], { ...ctxOf(FULL), data: SWAP_DATA }).length;
    const b = { row: before('horizontal pull'), biceps: before('biceps'), rear: before('rear delt') };
    await setUsableCandidates();
    const after = (p: Pattern) => deckPool(items[slotOf(items, p)]!, items, [items[slotOf(items, p)]!.id], ctxOf(FULL)).length;
    expect(after('horizontal pull')).toBeGreaterThan(b.row);
    expect(after('biceps')).toBeGreaterThan(b.biceps);
    expect(after('rear delt')).toBeGreaterThan(b.rear);
  });
  it('a candidate joins the deck pool only once the deck candidates are set, and only in the decks (SWAP_DATA keeps its ladders)', async () => {
    const before = PATTERNS.map((p) => SWAP_DATA.patterns[p].candidates.length);
    await setUsableCandidates();
    expect(PATTERNS.map((p) => SWAP_DATA.patterns[p].candidates.length)).toEqual(before);
    expect(PATTERNS.reduce((n, p) => n + DECK_SWAP_DATA.patterns[p].candidates.length, 0)).toBeGreaterThan(before.reduce((a, b) => a + b, 0));
    setDeckCandidates([]);
    expect(PATTERNS.map((p) => DECK_SWAP_DATA.patterns[p].candidates.length)).toEqual(before);
  });
  it('DECK_NEAR only widens FALLBACK (plans keep FALLBACK)', () => {
    for (const p of PATTERNS) for (const near of FALLBACK[p]) expect(DECK_NEAR[p]).toContain(near);
  });
});

describe('DECK1 (C): no early dead end', () => {
  it('when the fresh options run out the skipped moves come back, least recently skipped first; a hidden one never does', () => {
    const items = pullDay(FULL);
    const at = slotOf(items, 'rear delt');
    let deck = [...items];
    let skipped: string[] = [];
    const seen: string[] = [deck[at]!.id];
    let next = slotOptions(deck[at]!, deck, skipped, ctxOf(FULL));
    while (!next.again && next.options[0]) {
      skipped = skip(skipped, deck[at]!.id);
      deck = deck.map((it, j) => (j === at ? { ...it, id: next.options[0]!.id } : it));
      seen.push(deck[at]!.id);
      next = slotOptions(deck[at]!, deck, skipped, ctxOf(FULL));
    }
    expect(next.again).toBe(true);
    // The first card of the slot was skipped first: it comes back first.
    expect(next.options[0]!.id).toBe(seen[0]);
    expect(next.options.map((o) => o.id)).toEqual(seen.slice(0, -1));
    // Hidden: never back.
    const hidden = seen[0]!;
    expect(againPool(deck[at]!, deck, skipped, ctxOf(FULL, [hidden])).some((o) => o.id === hidden)).toBe(false);
    // Skipping a returned move makes it the most recent: the next one comes first.
    const s2 = skip(skipped, deck[at]!.id);
    const back = { ...deck[at]!, id: seen[0]! };
    const after = slotOptions(back, deck.map((it, j) => (j === at ? back : it)), skip(s2, seen[0]!), ctxOf(FULL));
    expect(after.again).toBe(true);
    expect(after.options[0]!.id).toBe(seen[1]);
  });
  it('a move in another slot never comes back in this slot', () => {
    const items = pullDay(FULL);
    const at = slotOf(items, 'horizontal pull');
    const other = items.find((_, i) => i !== at)!;
    expect(againPool(items[at]!, items, [other.id], ctxOf(FULL))).toEqual([]);
  });
  it('a slot with one option: no second pass (the honest end line stays)', () => {
    const one: QuickItem = { ...pullDay(FULL)[0]!, id: 'X', slot: 'X' };
    expect(slotOptions(one, [one], [], ctxOf({ equipment: [], dumbbellRange: null }))).toEqual({ options: [], again: false });
  });
});

describe('DECK1 (E): plans and quick builds are byte identical with the deck candidates set', () => {
  const inputs = [
    { goals: ['muscle'] as const, days: 3, minutes: 45, gym: FULL },
    { goals: ['strength'] as const, days: 5, minutes: 60, gym: FULL },
    { goals: ['fat_loss'] as const, days: 4, minutes: 30, gym: HOTEL },
    { goals: ['health'] as const, days: 2, minutes: 45, gym: { equipment: [], dumbbellRange: null } as GymKit },
    { goals: ['muscle'] as const, days: 6, minutes: 75, gym: HOTEL, experience: '3y' as const },
  ];
  const targets: TrainTargetId[] = ['pull', 'push', 'legs', 'full', 'chest', 'back', 'abs'];
  const snapshot = () =>
    JSON.stringify({
      plans: inputs.map((i) => generate({ ...i, goals: [...i.goals] })),
      quick: [FULL, HOTEL].flatMap((gym) => targets.map((t) => buildTarget({ id: t, builds: t }, { base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes: 45, recent: [] }, QUICK_DEPS))),
    });
  it('the same seeded plans and quick decks before and after the usable candidates are set', async () => {
    const before = snapshot();
    expect(await setUsableCandidates()).toBeGreaterThan(0);
    expect(snapshot()).toBe(before);
  }, 120_000);
});
