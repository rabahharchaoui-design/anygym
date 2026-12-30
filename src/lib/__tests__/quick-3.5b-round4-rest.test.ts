// PLAN 3.5b: Quick workout ideas, round 4, the rest of the critic list.
import { describe, expect, it, vi } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { PLANS } from '../../data/plans';
import { profileFor } from '../../data/order';
import type { GymKit } from '../picker';
import type { GeneratorInput } from '../generator';
import { presetEquipment } from '../intake/funnel';
import type { ExperienceId } from '../intake/options';
import type { Muscle } from '../order';
import { buildIdeas, buildStyleCards, fewerLine, planConcept, QUICK_MINUTES, shortLine } from '../quick';
import { densityFor, STYLES } from '../quickStyles';
import { FULL, EXPS, NOW, DAY, placeGym } from './fixtures/quick-3.5b';
// PLAN 3.6u: a heavy test (slowest about 664 ms on a laptop; the GitHub runner is about six to eight times slower and
// one timed out at the 5 s default). An explicit limit sized for the runner, never a retry.
vi.setConfig({ testTimeout: 30_000 });

describe('3.5b round 4, the rest of the critic list', () => {
  const HOTEL: GymKit = { equipment: presetEquipment('hotel'), dumbbellRange: { min: 5, max: 50, step: 5 } };
  const ideas = (base: GeneratorInput, minutes: number, extra: Partial<Parameters<typeof buildIdeas>[0]> = {}) => buildIdeas({ base, minutes, recent: [], ...extra }, QUICK_DEPS);

  it('B1: the hotel preset at 30, 45 and 60: every card filled to the minutes (G\'s count), 4 cards or the honest reason, a More ideas row', () => {
    for (const hist of [false, true])
      for (const m of [30, 45, 60]) {
        const extra = hist ? { recent: ['quads', 'glutes'] as Muscle[], lastTrained: { quads: NOW - DAY, glutes: NOW - DAY, back: NOW - 4 * DAY } as Partial<Record<Muscle, number>>, now: NOW } : {};
        const got = ideas({ goals: ['muscle'], experience: '1_2y', gym: HOTEL }, m, extra);
        const label = `hotel ${m} hist=${hist}`;
        // PLAN D0: G approved Dumbbell_Squat, so a hotel has a leg lift: the honest reason is the minutes.
        if (got.cards.length < 4) expect(got.fewer, label).toMatch(/different enough to show together/);
        else expect(got.fewer).toBeUndefined();
        for (const c of got.cards) {
          if (c.id !== 'strength') expect(c.items.length, `${label} ${c.id}`).toBeGreaterThanOrEqual(densityFor(m).min);
          expect(c.minutes, `${label} ${c.id}`).toBeLessThanOrEqual(m);
          if (c.minutes < m - 2) expect(shortLine(c), `${label} ${c.id}`).not.toBeNull();
        }
        if (!hist) expect(got.more.length, label).toBeGreaterThan(0);
      }
    // The rested muscles rank a style card's moves, never remove them: the pump still opens on a big lift.
    const pump = buildStyleCards({ base: { goals: ['muscle'], experience: '1_2y', gym: HOTEL }, minutes: 30, recent: ['chest', 'back'] }, QUICK_DEPS).get('pump')!;
    expect(pump[0]!.items.length).toBeGreaterThanOrEqual(5);
  });

  it('B2: one test per joint, on every card and every More idea, full gym and hotel', () => {
    const banned: Record<string, (id: string, name: string) => boolean> = {
      knees: (_id, name) => /leg extension|squat|lunge/i.test(name) && !/bodyweight squat/i.test(name),
      lower_back: (_id, name) => /good morning|deadlift|bent over|back extension|barbell squat|back squat/i.test(name),
      shoulders: (_id, name) => /overhead press|shoulder press|military|arnold|\bdips?\b|upright/i.test(name),
      wrists: (id) => /barbell-bicep-curl|skullcrusher/i.test(id),
      hips: (id) => /sumo|adductor|abductor/i.test(id),
      neck: (id) => /shrug|upright/i.test(id),
    };
    for (const [joint, bad] of Object.entries(banned)) {
      let seen = 0;
      for (const gym of [FULL, HOTEL])
        for (const experience of ['new', '1_2y'] as ExperienceId[])
          for (const m of QUICK_MINUTES) {
            const got = ideas({ goals: ['muscle'], experience, easyOn: [joint], gym }, m);
            for (const c of [...got.cards, ...got.more])
              for (const it of c.items) {
                seen++;
                expect(bad(it.id, it.name), `${joint} ${m} ${c.id}: ${it.name}`).toBe(false);
              }
          }
      expect(seen, joint).toBeGreaterThan(50);
    }
  });

  it('B3: a brand new lifter (with history or a plan too) gets Easy start first and never Strength focus', () => {
    const split = PLANS.find((x) => x.id === 'five-day-split')!;
    for (const m of QUICK_MINUTES)
      for (const easyOn of [[], ['knees']]) {
        const base: GeneratorInput = { goals: ['muscle'], experience: 'new', easyOn, gym: FULL };
        const hist = { recent: ['chest'] as Muscle[], lastTrained: { chest: NOW - DAY, back: NOW - 5 * DAY } as Partial<Record<Muscle, number>>, now: NOW };
        const a = ideas(base, m, hist);
        expect(a.cards[0]!.id, `${m}`).toBe('easy');
        expect([...a.cards, ...a.more].some((c) => c.id === 'strength')).toBe(false);
        const plan = planConcept({ plan: split, dayIndex: 0, weekIndex: 0, minutes: m, gym: FULL, experience: 'new', easyOn }, QUICK_DEPS);
        const b = ideas(base, m, { ...hist, plan });
        expect(b.cards.map((c) => c.id).slice(0, plan ? 2 : 1)).toEqual(plan ? ['plan', 'easy'] : ['easy']);
      }
  });

  it('B4: a full body card always holds a real leg lift and opens on a big lift, never an isolation; pull ups are 5 to 8 reps', () => {
    for (const gym of [FULL, placeGym('home'), HOTEL])
      for (const experience of EXPS)
        for (const m of QUICK_MINUTES)
          for (const c of buildStyleCards({ base: { goals: ['muscle'], experience, gym }, minutes: m, recent: [] }, QUICK_DEPS).get('circuit') ?? []) {
            const ps = c.items.map((it) => profileFor(it.id));
            expect(ps.some((p) => p.pattern !== null && ['squat', 'hinge', 'lunge', 'glutes'].includes(p.pattern) && p.tier <= 1)).toBe(true);
            expect(ps[0]!.role === 'lift' && ps[0]!.tier <= 1).toBe(true);
            for (const it of c.items) if (/pull.?up|chin.?up/i.test(it.name)) expect(it.reps).toEqual([5, 8]);
          }
    // honest(): "legs" is a real leg pattern; a back extension or a leg extension alone is not.
    const ps = ['hyperextension-roman-chair-back-extension', 'dumbbell-bench-press', 'cable-seated-close-grip-row'].map((id) => profileFor(id));
    expect(STYLES.circuit.honest(ps, [{ group: 0 }, { group: 0 }, { group: 0 }])).toBe(false);
  });

  it('B5: Strength focus on a full gym at 60 holds 5 lifts (a press and a pull among them) and no reason line', () => {
    for (const c of buildStyleCards({ base: { goals: ['muscle'], experience: '1_2y', gym: FULL }, minutes: 60, recent: [] }, QUICK_DEPS).get('strength')!) {
      expect(c.items.length).toBe(5);
      expect(c.items.some((it) => it.pattern === 'horizontal push' || it.pattern === 'vertical push')).toBe(true);
      expect(c.items.some((it) => it.pattern === 'horizontal pull' || it.pattern === 'vertical pull')).toBe(true);
      expect(shortLine(c)).toBeNull();
    }
  });

  it('M6: a pump\'s first pair is its main lift with a move of another area (push + pull, legs + upper)', () => {
    const area = (p: string | null) => (p === null ? null : ['squat', 'hinge', 'lunge', 'glutes', 'quads isolation', 'hamstrings isolation'].includes(p) ? 'legs' : ['horizontal push', 'vertical push', 'chest isolation', 'triceps'].includes(p) ? 'push' : ['horizontal pull', 'vertical pull', 'rear delt', 'biceps'].includes(p) ? 'pull' : null);
    for (const gym of [FULL, HOTEL])
      for (const m of QUICK_MINUTES)
        for (const c of buildStyleCards({ base: { goals: ['muscle'], experience: '1_2y', gym }, minutes: m, recent: [] }, QUICK_DEPS).get('pump') ?? []) {
          const [a, b] = c.items;
          expect(a!.group).toBe(0);
          expect(b!.group).toBe(0);
          expect(area(a!.pattern)).not.toBeNull();
          expect(area(b!.pattern)).not.toBeNull();
          expect(area(a!.pattern)).not.toBe(area(b!.pattern));
          expect(c.line).not.toMatch(/Moves in pairs/);
        }
  });

  it('B1: the line under fewer cards says why and never claims it is all the gym can do while More ideas has more', () => {
    expect(fewerLine(4, 30, false, undefined)).toBeUndefined();
    expect(fewerLine(0, 30, false, undefined)).toBeUndefined();
    expect(fewerLine(2, 30, false, undefined)).toBe('This gym has no leg lift we can show you yet, so these are the workouts different enough to show together.');
    expect(fewerLine(1, 45, false, undefined, 2)).toBe('This gym has no leg lift we can show you yet, so this is the one workout different enough to show together. More ideas has other kinds.');
    expect(fewerLine(3, 30, false, ['knees'], 1)).toMatch(/^Going easy on your knees leaves no leg lift/);
    expect(fewerLine(3, 60, true, undefined)).toBe('In 60 min these are the workouts different enough to show together here.');
    for (const m of QUICK_MINUTES) {
      const got = buildIdeas({ base: { goals: ['muscle'], experience: '1_2y', gym: HOTEL }, minutes: m, recent: [] }, QUICK_DEPS);
      expect(got.fewer ?? '').not.toMatch(/all (this gym|the different)/i);
      if (got.more.length && got.fewer) expect(got.fewer).toMatch(/More ideas has other kinds\.$/);
    }
  });

  it('M12: a full gym always offers a More ideas row, with or without history', () => {
    for (const m of QUICK_MINUTES)
      for (const experience of ['new', '1_2y', '3y'] as ExperienceId[]) {
        const got = ideas({ goals: ['muscle'], experience, gym: FULL }, m);
        // PLAN D0: with G's 99 sure demos every style that can be built may already be one of the 4
        // cards (a new lifter at 30 min: circuit, pump, arms and abs, easy): then More has nothing new.
        const built = [...buildStyleCards({ base: { goals: ['muscle'], experience, gym: FULL }, minutes: m, recent: [] }, QUICK_DEPS).keys()];
        const allShown = built.every((id) => got.cards.some((c) => c.id === id));
        if (!allShown) expect(got.more.length, `${experience} ${m}`).toBeGreaterThan(0);
      }
  });
});
