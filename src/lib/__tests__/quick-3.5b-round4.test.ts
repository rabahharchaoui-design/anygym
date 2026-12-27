// PLAN 3.5b: Quick workout ideas, round 4 (ux-critic).
import { describe, expect, it, vi } from 'vitest';
import type { EquipmentId } from '../../db/types';
import { QUICK_DEPS } from '../../data/quick';
import { PLANS } from '../../data/plans';
import { SWAP_DATA } from '../../data/patterns';
import { profileFor } from '../../data/order';
import type { GymKit } from '../picker';
import type { GeneratorInput } from '../generator';
import type { ExperienceId } from '../intake/options';
import { isHeavy } from '../order';
import { requiresOf } from '../swap';
import { buildIdeas, buildStyleCards, metaLine, planConcept, QUICK_MINUTES, quickAvoids, shortLine } from '../quick';
import { densityFor } from '../quickStyles';
import { rng, loadedHeavy, FULL, randomGym, randomInput } from './fixtures/quick-3.5b';
// PLAN 3.6u: a heavy test (slowest about 664 ms on a laptop; the GitHub runner is about six to eight times slower and
// one timed out at the 5 s default). An explicit limit sized for the runner, never a retry.
vi.setConfig({ testTimeout: 30_000 });

describe('3.5b round 4 (ux-critic)', () => {
  const HOTEL: GymKit = { equipment: ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike'] as EquipmentId[], dumbbellRange: { min: 5, max: 50, step: 5 } };
  const JOINTS = ['knees', 'lower_back', 'shoulders', 'wrists', 'neck', 'hips'];

  it('B1: hotel cards hold G\'s count for the minutes, fill to the chip, and never claim the gym ran out while it has more', () => {
    for (const experience of ['new', '1_2y', '3y'] as ExperienceId[])
      for (const m of [30, 45, 60]) {
        const cards = buildIdeas({ base: { goals: ['muscle'], experience, gym: HOTEL }, minutes: m, recent: [] }, QUICK_DEPS).cards;
        expect(cards.length, `${experience} ${m}`).toBeGreaterThan(0);
        for (const c of cards) {
          const label = `${experience} ${m} ${c.id}: ${c.items.map((it) => it.name).join(', ')}`;
          if (c.id !== 'strength') expect(c.items.length, label).toBeGreaterThanOrEqual(densityFor(m).min);
          expect(c.minutes, label).toBeLessThanOrEqual(m);
          if (c.minutes < m - 2) expect(shortLine(c), label).not.toBeNull();
          expect(shortLine(c) ?? '', label).not.toMatch(/All this gym can do/);
        }
      }
  });

  it('B2: every Go easy on joint is respected on every card (knees: no leg extension or loaded squat, never a legs only Easy start)', () => {
    for (const joint of JOINTS)
      for (const gym of [FULL, HOTEL])
        for (const m of QUICK_MINUTES) {
          const base: GeneratorInput = { goals: ['muscle'], experience: 'new', easyOn: [joint], gym };
          const ideas = buildIdeas({ base, minutes: m, recent: [] }, QUICK_DEPS);
          for (const c of [...ideas.cards, ...ideas.more])
            for (const it of c.items) expect(quickAvoids([joint], profileFor(it.id)), `${joint} ${m} ${c.id} ${it.id}`).toBe(false);
          if (joint === 'knees') {
            for (const c of [...ideas.cards, ...ideas.more]) {
              const names = c.items.map((it) => it.name);
              expect(names.some((n) => /leg extension|squat/i.test(n) && !/leg press|bodyweight squat/i.test(n)), `${m} ${c.id} ${names.join(', ')}`).toBe(false);
              // One knee dominant move at most (a leg press or a bodyweight squat).
              expect(c.items.filter((it) => profileFor(it.id).pattern === 'squat').length, `${m} ${c.id}`).toBeLessThanOrEqual(1);
            }
            const easy = ideas.cards.find((c) => c.id === 'easy');
            if (easy) expect(easy.variant).not.toBe('legs');
          }
        }
    // The rule itself, per joint.
    const p = (id: string) => profileFor(id);
    expect(quickAvoids(['knees'], p('leg-extension'))).toBe(true);
    expect(quickAvoids(['knees'], p('barbell-back-squat'))).toBe(true);
    // Issue 19: the plans' rule: the leg press and a squat with no weight stay.
    expect(quickAvoids(['knees'], p('leg-press'))).toBe(false);
    expect(quickAvoids(['knees'], p('Bodyweight_Squat'))).toBe(false);
    expect(quickAvoids(['knees'], p('hip-thrust'))).toBe(false);
    expect(quickAvoids(['lower_back'], p('deadlift'))).toBe(true);
    expect(quickAvoids(['lower_back'], p('barbell-bent-over-row'))).toBe(true);
    expect(quickAvoids(['lower_back'], p('cable-seated-close-grip-row'))).toBe(false);
    expect(quickAvoids(['shoulders'], p('overhead-press'))).toBe(true);
    expect(quickAvoids(['wrists'], p('barbell-bicep-curl'))).toBe(true);
    expect(quickAvoids(['hips'], p('dumbbell-bench-press'))).toBe(false);
  });

  it('B3: a brand new lifter never sees Strength focus and gets Easy start first (second after the plan)', () => {
    const split = PLANS.find((x) => x.id === 'five-day-split')!;
    for (const gym of [FULL, HOTEL])
      for (const m of QUICK_MINUTES) {
        const base: GeneratorInput = { goals: ['muscle'], experience: 'new', gym };
        const ideas = buildIdeas({ base, minutes: m, recent: [] }, QUICK_DEPS);
        expect([...ideas.cards, ...ideas.more].some((c) => c.id === 'strength')).toBe(false);
        expect(ideas.cards[0]!.id, `${m}`).toBe('easy');
        // No heavy barbell lift for a brand new lifter, anywhere.
        for (const c of ideas.cards) for (const it of c.items) expect(isHeavy(profileFor(it.id)) && requiresOf(SWAP_DATA, it.id)!.some((g) => g.every((x) => x === 'barbell_rack')), `${m} ${c.id} ${it.id}`).toBe(false);
        const plan = planConcept({ plan: split, dayIndex: 1, weekIndex: 0, minutes: m, gym, experience: 'new' }, QUICK_DEPS);
        if (!plan) continue;
        const withPlan = buildIdeas({ base, minutes: m, recent: [], plan }, QUICK_DEPS).cards;
        expect(withPlan[0]!.id).toBe('plan');
        if (withPlan.some((c) => c.id === 'easy')) expect(withPlan[1]!.id).toBe('easy');
      }
  });

  it('B4: a Full body circuit has a real leg lift, opens on a compound, holds one heavy lift at most (a leg lift, on its own) and no pull ups for newer lifters', () => {
    const r = rng(404);
    let seen = 0;
    for (let n = 0; n < 120; n++) {
      const gym = randomGym(r);
      const base = randomInput(r, gym);
      for (const m of QUICK_MINUTES) {
        const c = buildStyleCards({ base, minutes: m, recent: [] }, QUICK_DEPS).get('circuit')?.[0];
        if (!c) continue;
        seen++;
        const ps = c.items.map((it) => profileFor(it.id));
        const label = `${m}: ${c.items.map((it) => it.name).join(', ')}`;
        expect(ps.some((p) => p.pattern !== null && ['squat', 'hinge', 'lunge', 'glutes'].includes(p.pattern) && p.tier <= 1), label).toBe(true);
        expect(ps[0]!.tier <= 1 && ps[0]!.role === 'lift', label).toBe(true);
        const heavy = c.items.filter((it) => loadedHeavy(it.id));
        expect(heavy.length, label).toBeLessThanOrEqual(1);
        for (const it of heavy) {
          expect(it.group, label).toBeUndefined();
          expect(['squat', 'hinge', 'lunge', 'glutes']).toContain(profileFor(it.id).pattern);
        }
        if (base.experience !== '3y') expect(c.items.some((it) => /pull.?up/i.test(it.name)), label).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('B5: Strength focus on a full gym holds 4 lifts at 45 and 5 at 60 before any extra set', () => {
    for (const [m, n] of [[45, 4], [60, 5]] as const) {
      const c = buildStyleCards({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: m, recent: [] }, QUICK_DEPS).get('strength')!;
      for (const v of c) {
        expect(v.items.length, `${m} ${v.variant}`).toBe(n);
        expect(shortLine(v)).toBeNull();
      }
    }
  });

  it('M6: a Pairs, back to back opens on a main lift, holds one calf move at most, and its line names the muscles it pairs', () => {
    for (const gym of [FULL, HOTEL])
      for (const m of QUICK_MINUTES)
        for (const c of buildStyleCards({ base: { goals: ['muscle'], experience: '1_2y', gym }, minutes: m, recent: [] }, QUICK_DEPS).get('pump') ?? []) {
          const ps = c.items.map((it) => profileFor(it.id));
          expect(ps[0]!.tier <= 1, `${m} ${c.variant}`).toBe(true);
          expect(ps.filter((p) => p.pattern === 'calves').length).toBeLessThanOrEqual(1);
          expect(c.line).toMatch(/^[A-Z][a-z ,]+ pairs$/);
          expect(c.chip).toBe('Pairs');
        }
  });

  it('M9: one vocabulary on every card: pairs and rounds, never supersets or "1 circuit"', () => {
    for (const gym of [FULL, HOTEL])
      for (const m of QUICK_MINUTES)
        for (const c of buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym }, minutes: m, recent: [] }, QUICK_DEPS).cards) {
          const line = metaLine(c.items, c.minutes);
          expect(line).not.toMatch(/superset|circuit/i);
          expect(c.chip).not.toMatch(/superset/i);
          // A circuit card counts its rounds; a pairs card its pairs.
          if (c.chip === 'Circuit') expect(line).toMatch(/· \d+ rounds? ·/);
          if (c.chip === 'Pairs') expect(line).toMatch(/· \d+ pairs? ·/);
        }
    expect(metaLine([{ sets: 3, group: 0 }, { sets: 3, group: 0 }, { sets: 3, group: 0 }, { sets: 3, group: 0 }], 14)).toBe('4 exercises · 3 rounds · ~14 min');
    expect(metaLine([{ sets: 3, group: 0 }, { sets: 3, group: 0 }, { sets: 3, group: 1 }, { sets: 3, group: 1 }, { sets: 3 }, { sets: 3 }], 30)).toBe('6 exercises · 2 pairs · ~30 min');
  });
});
