// PLAN 3.5b: the gyms, random inputs and card checks the quick-3.5b tests share.
import { expect } from 'vitest';
import { EQUIPMENT_IDS, type EquipmentId } from '../../../db/types';
import { SWAP_DATA } from '../../../data/patterns';
import { demoFor } from '../../../data/exerciseInfo';
import { profileFor } from '../../../data/order';
import type { GymKit } from '../../picker';
import type { GeneratorInput } from '../../generator';
import { presetEquipment } from '../../intake/funnel';
import { EXPERIENCE, PLACES, type ExperienceId, type GoalId } from '../../intake/options';
import type { Muscle } from '../../order';
import { requiresOf } from '../../swap';
import { conceptMinutes, gearOf, metaLine, sureGear, type Concept, type QuickItem } from '../../quick';
import { diverse, heavyLift, STYLE_ORDER, STYLES } from '../../quickStyles';

/** A small seeded random (mulberry32): the same cases every run. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** SPEC 22 rules 5 and 6 are for loaded lifts: a bodyweight squat is never a card's heavy lift (heavyLift). */
export const loadedHeavy = (id: string) => heavyLift(profileFor(id), requiresOf(SWAP_DATA, id));
export const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
export const some = <T,>(r: () => number, xs: readonly T[], p: number): T[] => xs.filter(() => r() < p);

export const FULL: GymKit = { equipment: [...EQUIPMENT_IDS], dumbbellRange: { min: 5, max: 100, step: 5 } };
export const MUSCLES: Muscle[] = ['quads', 'glutes', 'hamstrings', 'lower back', 'calves', 'chest', 'front delts', 'side delts', 'rear delts', 'back', 'biceps', 'triceps', 'abs'];
export const GOALS: GoalId[] = ['muscle', 'strength', 'fat_loss', 'health', 'tone', 'athletic', 'comeback', 'race'];
export const EXPS = EXPERIENCE.map((e) => e.id) as ExperienceId[];
export const NOW = new Date(2026, 10, 9, 18, 0).getTime();
export const DAY = 86_400_000;

export const placeGym = (place: (typeof PLACES)[number]['id']): GymKit => {
  const equipment = presetEquipment(place);
  return { equipment, dumbbellRange: equipment.includes('dumbbells') ? { min: 5, max: 50, step: 5 } : null };
};

export function randomGym(r: () => number): GymKit {
  if (r() < 0.3) return placeGym(pick(r, PLACES).id);
  const equipment = some(r, EQUIPMENT_IDS, 0.2 + r() * 0.7) as EquipmentId[];
  return { equipment, dumbbellRange: r() < 0.8 ? { min: 5, max: 50 + Math.floor(r() * 4) * 10, step: 5 } : null };
}

export function randomInput(r: () => number, gym: GymKit): GeneratorInput {
  const input: GeneratorInput = { goals: [pick(r, GOALS)], experience: pick(r, EXPS), gym };
  if (r() < 0.3) input.easyOn = some(r, ['lower_back', 'knees', 'shoulders', 'wrists', 'neck', 'hips'], 0.4);
  if (r() < 0.2) input.never = some(r, ['leg-press', 'dumbbell-lateral-raise', 'crunch', 'barbell-back-squat', 'cable-tricep-pushdown'], 0.5);
  return input;
}

export function randomHistory(r: () => number) {
  const lastTrained: Partial<Record<Muscle, number>> = {};
  if (r() < 0.7) for (const m of some(r, MUSCLES, 0.5)) lastTrained[m] = NOW - Math.floor(r() * 12) * DAY - Math.floor(r() * 10) * 3_600_000;
  const recent = MUSCLES.filter((m) => lastTrained[m] !== undefined && NOW - lastTrained[m]! < 3 * DAY);
  const done: string[] = some(r, STYLE_ORDER, 0.3).slice(0, 2);
  return { lastTrained, recent, done };
}

/** The pairs of cards on screen are all diverse (and so is every card More ideas can swap in). */
export function expectDiverse(cards: readonly Concept[], label: string) {
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++) expect(diverse(cards[i]!.primary, cards[j]!.primary), `${label}: ${cards[i]!.id} vs ${cards[j]!.id}`).toBe(true);
}

/** Every card: sure demos, sure gear, a true name, its own estimate and meta line. */
export function expectHonestCards(cards: readonly Concept[], gym: GymKit, minutes: number, label: string) {
  for (const c of cards) {
    // 3.5b round 2: the plan card may be the honest smaller one (1 or 2 lifts) when the day cannot fit.
    expect(c.items.length, `${label} ${c.id}`).toBeGreaterThanOrEqual(c.id === 'plan' ? 1 : 3);
    for (const it of c.items) {
      expect(demoFor(it.id), `${label} ${c.id} ${it.id} demo`).not.toBeNull();
      expect(sureGear(SWAP_DATA, it.id, gym), `${label} ${c.id} ${it.id} gear`).toBe(true);
    }
    expect(new Set(c.items.map((it) => SWAP_DATA.sameAs(it.id))).size).toBe(c.items.length);
    expect(c.minutes).toBe(conceptMinutes(c));
    expect(c.minutes, `${label} ${c.id} over the chip`).toBeLessThanOrEqual(minutes);
    // More than 2 min under the chip only with its reason said on the card.
    if (c.minutes < minutes - 2) expect(c.short, `${label} ${c.id} short without a reason`).toBeDefined();
    if (c.id !== 'plan' && c.id !== 'fresh' && c.id !== 'focus') expect(STYLES[c.id].honest(c.items.map((it) => profileFor(it.id)), c.items), `${label} ${c.id} honest`).toBe(true);
    // Partners of a superset or circuit have the same sets (3.6a) and the same rest.
    const groups = new Map<number, QuickItem[]>();
    for (const it of c.items) if (it.group !== undefined) groups.set(it.group, [...(groups.get(it.group) ?? []), it]);
    for (const g of groups.values()) {
      expect(g.length).toBeGreaterThan(1);
      expect(new Set(g.map((it) => it.sets)).size).toBe(1);
      expect(new Set(g.map((it) => it.restSec)).size).toBe(1);
    }
    expect(c.gear).toEqual(gearOf(c.items.map((it) => it.id), SWAP_DATA, gym));
    expect(metaLine(c.items, c.minutes)).toMatch(/^\d+ exercises? (· \d+ (rounds?|pairs?) )*· ~\d+ min$/);
  }
}
