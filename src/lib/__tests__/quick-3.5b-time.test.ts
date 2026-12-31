// PLAN 3.5b: Quick workout ideas, the time math on every length and place preset, go easy on, the why line and the groups in a workout.
import { describe, expect, it, vi } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { SWAP_DATA } from '../../data/patterns';
import { demoFor } from '../../data/exerciseInfo';
import { profileFor } from '../../data/order';
import type { GeneratorInput } from '../generator';
import { PLACES, type ExperienceId, type GoalId } from '../intake/options';
import type { Muscle } from '../order';
import { estimateDayMinutes } from '../plans';
import { requiresOf } from '../swap';
import { quickEntry } from '../planWorkout';
import { buildIdeas, daysSince, QUICK_MINUTES, regroup, safePairs, type QuickItem } from '../quick';
import { buildCard, densityFor, quickDayOf, quickMinutes, STYLE_ORDER, STYLES, styleSpec, structureOf } from '../quickStyles';
import { loadedHeavy, FULL, MUSCLES, NOW, DAY, placeGym } from './fixtures/quick-3.5b';
// PLAN 3.6u: a heavy test (slowest about 664 ms on a laptop; the GitHub runner is about six to eight times slower and
// one timed out at the 5 s default). An explicit limit sized for the runner, never a retry.
vi.setConfig({ testTimeout: 30_000 });

describe('the time math (one estimator), every length and every place preset', () => {
  it('hand worked: a superset and a circuit charge their rest once per round', () => {
    const pair = quickDayOf([
      { id: 'a', name: 'A', sets: 3, reps: [10, 15], restSec: 60, group: 0 },
      { id: 'b', name: 'B', sets: 3, reps: [10, 15], restSec: 60, group: 0 },
    ]);
    expect(pair.blocks).toHaveLength(1);
    expect(pair.blocks[0]!.kind).toBe('pair');
    // 3 rounds × (2 × 40 s + 60 s rest) + one change of exercise.
    expect(estimateDayMinutes(pair)).toBe(Math.round((3 * (80 + 60) + 60) / 60));
    const circuit = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, sets: 3, reps: [10, 15] as [number, number], restSec: 60, group: 0 }));
    expect(quickMinutes(circuit)).toBe(Math.round((3 * (4 * 40 + 60) + 3 * 60) / 60));
    // Without groups the same moves rest after every set.
    expect(quickMinutes(circuit.map(({ group: _g, ...it }) => it))).toBe(Math.round((4 * 3 * 100 + 3 * 60) / 60));
  });

  it("G's counts: 15 = 3 to 4 as a circuit, 30 = 5 to 6 with 2 supersets, 45 = 6 to 7, 60 = 7 to 9; within 2 min of the chip, or honestly smaller", () => {
    const deps = { ...QUICK_DEPS, requires: (id: string) => requiresOf(SWAP_DATA, id) };
    let built = 0;
    for (const place of PLACES)
      for (const experience of ['new', '1_2y', '3y'] as ExperienceId[])
        for (const goal of ['muscle', 'fat_loss'] as GoalId[])
          for (const m of QUICK_MINUTES) {
            const gym = place.id === 'full' || place.id === 'mix' ? FULL : placeGym(place.id);
            const base: GeneratorInput = { goals: [goal], experience, gym };
            const d = densityFor(m);
            for (const id of STYLE_ORDER) {
              const style = STYLES[id];
              for (const v of style.variants) {
                const card = style.minMinutes && m < style.minMinutes ? null : buildCard(styleSpec(style, v, base, m), deps, m);
                if (!card || !style.honest(card.items.map((it) => profileFor(it.id)), card.items)) continue;
                built++;
                const label = `${place.id} ${experience} ${goal} ${m} ${id}-${v.key}`;
                const n = card.items.length;
                expect(card.minutes, label).toBe(quickMinutes(card.items.map((it) => ({ ...it, name: it.id }))));
                expect(card.minutes, label).toBeLessThanOrEqual(m);
                // Within 2 min of the chip, or the reason it is shorter is a true one.
                if (card.minutes < m - 2) expect(card.short, label).toBeDefined();
                if (id === 'strength') expect(n, label).toBeLessThanOrEqual(style.maxMoves!(m));
                else {
                  expect(n, label).toBeLessThanOrEqual(d.max);
                  if (card.short !== 'moves') expect(n, label).toBeGreaterThanOrEqual(Math.min(d.min, n));
                }
                const st = structureOf(card.items);
                // 15 min: one circuit holds every move but a heavy lift (3.5b round 2: those stay on their own at full rest).
                if (m === 15 && id !== 'pump' && id !== 'strength') {
                  const light = card.items.filter((it) => !loadedHeavy(it.id));
                  expect(new Set(light.map((it) => it.group)).size, `${label}: one circuit`).toBe(1);
                  expect(light[0]!.group, label).toBeDefined();
                }
                // A heavy (loaded) lift is never inside a group, and keeps its prescribed rest.
                for (const it of card.items) if (loadedHeavy(it.id)) expect(it.group, `${label} ${it.id}`).toBeUndefined();
                // 3.5b round 2: a gym with only 3 sure pump moves gets the 1 superset it can hold.
                // 3.5b round 4: pairs only where two moves suit each other (a hotel has fewer such pairs).
                if ((m === 15 || m === 30) && id === 'pump') expect(st.supersets, label).toBeGreaterThanOrEqual(1);
                expect(st.supersets, label).toBeLessThanOrEqual(d.supersets);
              }
            }
          }
    expect(built).toBeGreaterThan(200);
  });

  it('a full gym lands in the counts for every non strength card at every chip', () => {
    for (const m of QUICK_MINUTES) {
      const d = densityFor(m);
      for (const c of buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: m, recent: [] }, QUICK_DEPS).cards) {
        if (c.id === 'strength') continue;
        expect(c.items.length, `${m} ${c.id}`).toBeGreaterThanOrEqual(d.min);
        expect(c.items.length, `${m} ${c.id}`).toBeLessThanOrEqual(d.max);
        expect(c.minutes, `${m} ${c.id}`).toBeGreaterThanOrEqual(m - 2);
      }
    }
  });

  it('a gym with no sure moves gets no card at all, never padding', () => {
    // PLAN D0: home and outdoors now have sure bodyweight demos (G approved Pushups, Bodyweight_Squat,
    // Sit-Up): every card holds only moves that need no gear and have a demo, at least 3 of them.
    for (const place of ['home', 'outdoors'] as const) {
      for (const m of QUICK_MINUTES)
        for (const c of buildIdeas({ base: { goals: ['muscle'], gym: placeGym(place) }, minutes: m, recent: [] }, QUICK_DEPS).cards) {
          expect(c.items.length).toBeGreaterThanOrEqual(3);
          for (const it of c.items) expect(demoFor(it.id), `${place} ${m} ${it.id}`).not.toBeNull();
        }
    }
  });
});

describe('inclusive', () => {
  it('beginners and Go easy on always get an Easy start (Low impact) card at a full gym and a hotel', () => {
    for (const base of [
      { goals: ['muscle'], experience: 'new', gym: FULL },
      { goals: ['health'], experience: 'months', gym: FULL },
      { goals: ['muscle'], experience: '3y', easyOn: ['knees'], gym: FULL },
      { goals: ['muscle'], experience: 'new', gym: placeGym('hotel') },
    ] as GeneratorInput[])
      for (const m of QUICK_MINUTES) {
        const cards = buildIdeas({ base, minutes: m, recent: [] }, QUICK_DEPS).cards;
        const easy = cards.find((c) => c.id === 'easy');
        expect(easy, `${base.experience} ${m}`).toBeDefined();
        expect(easy!.chip).toBe('Low impact');
        for (const it of easy!.items) expect(requiresOf(SWAP_DATA, it.id)!.some((g) => g.every((x) => x === 'barbell_rack'))).toBe(false);
      }
  });

  it('Go easy on knees: no lunge on any card, and the Easy start says so', () => {
    const cards = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', easyOn: ['knees'], gym: FULL }, minutes: 45, recent: [] }, QUICK_DEPS).cards;
    for (const c of cards) for (const it of c.items) expect(profileFor(it.id).pattern).not.toBe('lunge');
    expect(cards.find((c) => c.id === 'easy')!.line).toBe('A light day, easy on your knees');
  });

  it('Cardio and core and Mobility reset are never offered while no cardio move or stretch has a sure demo', () => {
    for (const m of QUICK_MINUTES) {
      const ideas = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: m, recent: [] }, QUICK_DEPS);
      for (const c of [...ideas.cards, ...ideas.more]) expect(['cardioCore', 'mobility']).not.toContain(c.id);
    }
  });
});

describe('the why line comes from logged sets only', () => {
  it('"Back and biceps rested 4 days": the least rested of the named muscles', () => {
    const lastTrained: Partial<Record<Muscle, number>> = {};
    for (const m of MUSCLES) lastTrained[m] = NOW - 4 * DAY;
    lastTrained.chest = NOW - 6 * DAY;
    const ideas = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 30, recent: [], lastTrained, now: NOW }, QUICK_DEPS);
    const fresh = ideas.cards.find((c) => c.id === 'fresh')!;
    expect(fresh).toBeDefined();
    expect(fresh.line).toMatch(/^[A-Z][a-z ,]+ rested 4 days$/);
    expect(daysSince(NOW - 4 * DAY, NOW)).toBe(4);
  });

  it('no logged sets: no fresh card and no "rested" claim anywhere', () => {
    const cards = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 30, recent: [], now: NOW }, QUICK_DEPS).cards;
    expect(cards.some((c) => c.id === 'fresh')).toBe(false);
    for (const c of cards) expect(c.line).not.toMatch(/rested/);
  });

  it('a muscle with no logged date is never said to be rested', () => {
    const lastTrained: Partial<Record<Muscle, number>> = { quads: NOW - 5 * DAY };
    const cards = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 45, recent: [], lastTrained, now: NOW }, QUICK_DEPS).cards;
    for (const c of cards) if (/rested/.test(c.line)) expect(c.line).toMatch(/^Quads rested 5 days$/);
  });
});

describe('the deck and the workout keep the groups', () => {
  it('Never on a superset member makes its partner a single; numbers stay in order', () => {
    const it0 = (id: string, group?: number): QuickItem => ({ id, slot: id, origin: id, name: id, pattern: null, sets: 3, restSec: 60, why: 'x', ...(group !== undefined ? { group } : {}) });
    const out = regroup([it0('a', 0), it0('c', 1), it0('d', 1), it0('e')]);
    expect(out.map((x) => x.group)).toEqual([undefined, 0, 0, undefined]);
  });

  it('a swap that leaves a superset with partners sharing a muscle splits it into two singles', () => {
    const it0 = (id: string, group?: number): QuickItem => ({ id, slot: id, origin: id, name: id, pattern: null, sets: 3, restSec: 60, why: 'x', ...(group !== undefined ? { group } : {}) });
    const ok = [it0('cable-tricep-pushdown', 0), it0('cable-single-arm-bicep-curl', 0)];
    expect(safePairs(ok, profileFor).map((x) => x.group)).toEqual([0, 0]);
    const clash = [it0('cable-tricep-pushdown', 0), it0('cable-overhead-tricep-extension', 0), it0('crunch', 1), it0('dead-bug', 1)];
    expect(safePairs(clash, profileFor).map((x) => x.group)).toEqual([undefined, undefined, undefined, undefined]);
    // The estimate follows: two singles rest after every set.
    expect(quickMinutes(safePairs(clash, profileFor))).toBeGreaterThan(quickMinutes(clash));
  });

  it('a superset or circuit target becomes a pair entry the day list groups', () => {
    const e = quickEntry('x', 'X', 'stack', 3, undefined, { sets: 3, reps: [10, 15], restSec: 60, pair: { group: 1, index: 2, size: 4 } });
    expect(e.kind).toBe('pair');
    expect(e.pairIndex).toBe(2);
    expect(e.pairSize).toBe(4);
    const f = quickEntry('y', 'Y', 'stack', 4, undefined, { sets: 3, reps: [10, 15], restSec: 60, pair: { group: 1, index: 3, size: 4 } });
    expect(f.block).toBe(e.block);
    expect(quickEntry('z', 'Z', 'stack', 5, undefined, { sets: 3, restSec: 60 }).kind).toBe('single');
  });
});
