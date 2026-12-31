// PLAN 3.5: the plan generator (SPEC 15, 22): order and pairs, determinism, and seeded properties over random intakes
// and gyms (fast-check is not installed: the generators are hand written and deterministic).
import { describe, expect, it } from 'vitest';
import { generate, GENERATOR_DEPS } from '../../data/generator';
import { definitionPlan } from '../../data/plans';
import { profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { generatePlan, hashText, type GeneratorInput } from '../generator';
import { canPair, easyOnAvoids, heaviestOf, isCompound, type Profile } from '../order';
import { supports } from '../swap';
import { FULL, HOTEL, NOTHING, ok, CANDIDATE, CATALOG, randomInput } from './generatorKit';
import { vi as viTimeout } from 'vitest';
// PLAN 3.6u: a heavy test file (the GitHub runner is six to eight times slower than a laptop). An explicit limit
// sized for the runner, never a retry.
viTimeout.setConfig({ testTimeout: 30_000 });

describe('order and pairs come from order.ts (SPEC 22)', () => {
  it('every day is in orderUnits order, pairs are safe and never hold the heaviest lift', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const input = randomInput(seed);
      const r = generate(input);
      if (!r.ok) continue;
      for (const d of r.plan.days) {
        const units = d.blocks.map((b) => ({ items: (b.type === 'single' ? [b] : b.items).map((i) => profileFor(i.id)), ref: b }));
        const all = units.flatMap((u) => u.items);
        const heaviest = heaviestOf(all);
        for (const b of d.blocks) {
          if (b.type !== 'superset') continue;
          const [a, c] = b.items.map((i) => profileFor(i.id)) as [Profile, Profile];
          expect(canPair(a, c, new Set(heaviest ? [heaviest.id] : [])), `${a.id} + ${c.id}`).toBe(true);
        }
        // Rule 3 holds: no isolation of a helper before a compound that needs it.
        all.forEach((p, i) => {
          if (isCompound(p) || p.role !== 'lift') return;
          for (const later of all.slice(i + 1)) if (isCompound(later)) expect(later.helpers.some((h) => p.targets.includes(h)), `seed ${seed}: ${p.id} before ${later.id}`).toBe(false);
        });
        // Rule 1: the big compounds first while fresh.
        const lastBig = all.map((p) => p.role === 'lift' && p.tier === 0).lastIndexOf(true);
        const firstSmall = all.findIndex((p) => p.role === 'lift' && p.tier >= 2);
        if (lastBig !== -1 && firstSmall !== -1) expect(lastBig, `seed ${seed} ${d.name}`).toBeLessThan(firstSmall);
      }
    }
  });
});

describe('properties over random intakes and gyms (seeded)', () => {
  const runs = Array.from({ length: 300 }, (_, i) => i + 1);
  it('every exercise is a catalog ladder candidate the gym surely has; no never, no easy-on lift; normalizes', () => {
    let built = 0;
    for (const seed of runs) {
      const input = randomInput(seed);
      const r = generate(input);
      if (!r.ok) {
        expect(r.reason).toMatch(/^Not enough moves (fit your equipment|left) for .+: \d of 3\./);
        expect(r.moves).toBeLessThan(3);
        continue;
      }
      built++;
      const plan = definitionPlan(r.plan);
      expect(plan, `seed ${seed}`).toBeDefined();
      const never = new Set((input.never ?? []).map(SWAP_DATA.sameAs));
      for (const d of r.plan.days) {
        const items = d.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items));
        expect(items.length, `seed ${seed} ${d.name}`).toBeGreaterThanOrEqual(3);
        expect(new Set(items.map((i) => SWAP_DATA.sameAs(i.id))).size).toBe(items.length);
        for (const it of items) {
          const c = CANDIDATE.get(it.id);
          expect(c, `${it.id} is a ladder candidate`).toBeDefined();
          expect(CATALOG.has(c!.id), `${c!.id} in the catalog`).toBe(true);
          expect(supports(c!.requires, input.gym), `seed ${seed}: ${it.id} doable here`).toBe(true);
          expect(never.has(SWAP_DATA.sameAs(it.id))).toBe(false);
          expect(easyOnAvoids(input.easyOn, profileFor(it.id))).toBe(false);
          if (profileFor(it.id).advanced) expect(input.experience).toBe('3y');
          expect(it.exercise).toBe(GENERATOR_DEPS.name(it.id));
        }
        if (d.finisher) expect(supports(d.finisher.requires, input.gym)).toBe(true);
      }
    }
    expect(built).toBeGreaterThan(100);
  });
  it('deterministic: the same inputs give the same plan and id, other inputs another id', () => {
    for (const seed of runs.slice(0, 60)) {
      const a = generate(randomInput(seed));
      const b = generate(randomInput(seed));
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
    const one = ok({ goals: ['muscle'], days: 3, gym: FULL });
    const two = ok({ goals: ['muscle'], days: 4, gym: FULL });
    expect(one.id).toMatch(/^mine-[0-9a-z]+$/);
    expect(one.id).not.toBe(two.id);
    expect(hashText('abc')).toBe(hashText('abc'));
  });
  it('never padding: a gym that cannot fill a day says so', () => {
    const r = generate({ goals: ['muscle'], days: 5, gym: NOTHING });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.dayName).toBe('Upper');
    expect(r.reason).toBe('Not enough moves fit your equipment for Upper: 1 of 3.');
    // Three full body days with just your body work, and say what is missing.
    const body = generate({ goals: ['muscle'], days: 3, gym: NOTHING });
    expect(body.ok).toBe(true);
    expect(body.ok && body.applied.gaps).toContain('horizontal pull');
  });
  it('the generator is pure: it never reads beyond its inputs', () => {
    const input: GeneratorInput = { goals: ['muscle'], days: 3, gym: HOTEL };
    expect(JSON.stringify(generatePlan(input, GENERATOR_DEPS))).toBe(JSON.stringify(generate(input)));
  });
});
