// Quick's guarantees hold for ANY set of sure demos, not only today's (the Sumo_Deadlift lesson: one
// more approved hinge gave the Full body circuit two heavy lifts and took a card away). Every train
// target, every time chip, five kinds of gym and three lifters, with (a) today's sure set, (b) every
// move in the swap ladders treated as sure and (c) seeded random subsets, nested so that each one
// holds the one before it. What SPEC 20.3, 22 and 7.4 promise of a built workout:
//   - never over the minutes picked, and only sure moves with sure gear, each option once;
//   - G's count for the minutes (15: 3 to 4, 30: 5 to 6, 45: 6 to 7, 60: 7 to 9), fewer only when
//     the card says why (`short`);
//   - a heavy (loaded) lift is never paired and keeps its full rest (SPEC 22 rules 5 and 6);
//   - the Full body circuit: a real leg lift, a push and a pull, one heavy lift at most (a leg lift,
//     on its own: SPEC 22 rule 5, the heaviest lift is never paired);
//   - more sure demos never take a workout away: what builds with a set still builds with more (an
//     area day whose better lead cannot fit the minutes says so instead: PLAN 3.5f best gear first).
import { describe, expect, it } from 'vitest';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import { QUICK_DEPS } from '../../data/quick';
import { presetEquipment } from '../intake/funnel';
import { HARD_SETS, hardSetsBy, isCompound } from '../order';
import type { GymKit } from '../picker';
import type { GeneratorInput } from '../generator';
import { QUICK_MINUTES, type QuickDeps } from '../quick';
import type { TrainTargetId } from '../quickCards';
import { sureGear } from '../quickDeck';
import { densityFor, heavyLift, realLegs } from '../quickStyles';
import { PULL, PUSH } from '../quickStyles/styleHelpers';
import { buildTarget, type TargetBuild } from '../quickTargets';
import { requiresOf, workoutIdOf, type Pattern } from '../swap';

const GYMS: Record<string, GymKit> = {
  none: { equipment: [], dumbbellRange: null },
  bands: { equipment: ['resistance_bands'], dumbbellRange: null },
  dumbbells: { equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } },
  hotel: { equipment: presetEquipment('hotel'), dumbbellRange: { min: 5, max: 50, step: 5 } },
  full: { equipment: [...EQUIPMENT_IDS] as EquipmentId[], dumbbellRange: { min: 5, max: 100, step: 5 } },
};
const LIFTERS: readonly Pick<GeneratorInput, 'experience'>[] = [{}, { experience: '1_2y' }, { experience: '3y' }];
const TARGETS: readonly TrainTargetId[] = ['push', 'pull', 'legs', 'chest', 'back', 'full', 'abs'];

/** Leg work that is easy on the knees (a squat here is a leg press or has no weight, checked below). */
const LEG_WORK: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'hamstrings isolation', 'glutes']);

/** Every move the swap ladders hold (the most Quick could ever show). */
const ALL = [...new Set(Object.values(QUICK_DEPS.data.patterns).flatMap((l) => l.candidates.map(workoutIdOf)))].sort();
const TODAY = new Set(ALL.filter((id) => QUICK_DEPS.usable(id)));

/** A small seeded random (mulberry32): the same cases every run. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nested sure sets from `from` towards every move: each holds the one before it. */
function ladderOf(seed: number, from: ReadonlySet<string>, steps: number): Set<string>[] {
  const r = rng(seed);
  const rest = ALL.filter((id) => !from.has(id)).sort(() => r() - 0.5);
  return Array.from({ length: steps }, (_, i) => new Set([...from, ...rest.slice(0, Math.round((rest.length * (i + 1)) / steps))]));
}

const depsOf = (sure: ReadonlySet<string>): QuickDeps => ({ ...QUICK_DEPS, usable: (id) => sure.has(id) });
/** Issue 19: every promise also holds with Go easy on set. */
type Person = Pick<GeneratorInput, 'experience' | 'easyOn'>;
const SORE_KNEES: readonly Person[] = [...LIFTERS, { experience: 'new' as const }].map((l) => ({ ...l, easyOn: ['knees'] }));
const key = (gym: string, lifter: Person, minutes: number, target: TrainTargetId) => `${gym} ${lifter.experience ?? 'no answers'} ${minutes} ${target}`;

/** Every build for one sure set, by key. */
function buildAll(sure: ReadonlySet<string>, people: readonly Person[] = LIFTERS): Map<string, TargetBuild> {
  const deps = depsOf(sure);
  const out = new Map<string, TargetBuild>();
  for (const [g, gym] of Object.entries(GYMS))
    for (const lifter of people)
      for (const minutes of QUICK_MINUTES)
        for (const t of TARGETS) out.set(key(g, lifter, minutes, t), buildTarget({ id: t, builds: t }, { base: { goals: ['muscle'], gym, ...lifter }, minutes, recent: [] }, deps));
  return out;
}

/** The promises one built workout keeps; the broken ones, in words. */
function broken(k: string, b: TargetBuild, sure: ReadonlySet<string>): string[] {
  if (!b.ok) return [];
  const g = k.split(' ')[0]!;
  const minutes = Number(k.split(' ').at(-2));
  const c = b.concept;
  const out: string[] = [];
  const say = (what: string) => out.push(`${k}: ${what} [${c.items.map((it) => it.id).join(', ')}] ${c.minutes} min`);
  if (c.minutes > minutes) say('over the minutes');
  for (const it of c.items) {
    if (!sure.has(it.id)) say(`${it.id} has no sure demo`);
    if (!sureGear(QUICK_DEPS.data, it.id, GYMS[g]!)) say(`${it.id} needs gear this gym may not have`);
  }
  if (new Set(c.items.map((it) => QUICK_DEPS.data.sameAs(it.id))).size !== c.items.length) say('one option twice');
  const ps = c.items.map((it) => QUICK_DEPS.profile(it.id));
  // SPEC 22 rules 5 and 6: a heavy (loaded) lift is never paired and keeps its 2 to 3 min of rest.
  const heavyAt = (i: number) => heavyLift(ps[i]!, requiresOf(QUICK_DEPS.data, c.items[i]!.id));
  for (const [i, it] of c.items.entries())
    if (heavyAt(i)) {
      if (it.group !== undefined) say(`${it.id}: a heavy lift in a pair or circuit`);
      if (it.restSec < 120) say(`${it.id}: a heavy lift resting ${it.restSec} s`);
    }
  if (b.builds === 'full' || b.builds === 'abs') {
    // G's count for the minutes (PLAN 3.5b), fewer only with the reason on the card.
    const d = densityFor(minutes);
    if (c.items.length > d.max) say(`more than ${d.max} moves`);
    if (c.items.length < d.min && !c.short) say(`fewer than ${d.min} moves and no reason said`);
  } else {
    // An area day (PLAN 3.5f, SPEC 22): its big compound first, and no muscle past 10 hard sets.
    if (!isCompound(ps[0]!)) say('an area day that does not open on a compound');
    for (const [m, n] of hardSetsBy(c.items.map((it, i) => ({ sets: it.sets, profile: ps[i]! })))) if (n > HARD_SETS.max) say(`${n} hard sets for ${m}`);
  }
  if (b.builds === 'full') {
    if (!ps.some(realLegs)) say('no real leg lift');
    if (!ps.some((p) => p.pattern !== null && PUSH.has(p.pattern))) say('no push');
    if (!ps.some((p) => p.pattern !== null && PULL.has(p.pattern))) say('no pull');
    const heavy = c.items.filter((_, i) => heavyAt(i));
    if (heavy.length > 1) say('two heavy lifts');
    for (const it of heavy) if (!realLegs(QUICK_DEPS.profile(it.id))) say(`${it.id}: a heavy lift that is not a leg lift`);
  }
  return out;
}

function expectGuarantees(sure: ReadonlySet<string>, label: string, people?: readonly Person[]): Map<string, TargetBuild> {
  const all = buildAll(sure, people);
  const bad = [...all].flatMap(([k, b]) => broken(k, b, sure));
  expect(bad, `${label}: ${bad.length} broken`).toEqual([]);
  return all;
}

/**
 * What builds with `less` still builds with `more` (more sure demos never take a workout away). One
 * honest exception (PLAN 3.5f: an area day leads with the best gear the gym has, "barbell bench if
 * there is a barbell, else dumbbells, else push ups"): when a better lead gets its demo and its full
 * rest cannot fit the minutes, that area day says it does not fit this time (it builds at another).
 */
function expectNoneLost(less: Map<string, TargetBuild>, more: Map<string, TargetBuild>, label: string) {
  const area = (k: string) => !k.endsWith(' full') && !k.endsWith(' abs');
  const honest = (k: string, m: TargetBuild) => area(k) && !m.ok && m.reason === 'no-fit';
  const lost = [...less].filter(([k, b]) => b.ok && !more.get(k)!.ok && !honest(k, more.get(k)!)).map(([k]) => k);
  expect(lost, `${label}: built before, not with more sure demos`).toEqual([]);
}

describe('Quick holds its promises for any set of sure demos', () => {
  it("(a) today's sure demos", () => {
    expect(TODAY.size).toBeGreaterThan(50);
    expectGuarantees(TODAY, 'today');
  });

  it('(b) every move in the ladders treated as sure, and nothing that built today is lost', () => {
    expectNoneLost(buildAll(TODAY), expectGuarantees(new Set(ALL), 'every move'), 'today to every move');
  });

  it('go easy on knees: a workout still builds at every gym, a legs or full body one with leg work (or it says why not), and never a loaded squat, lunge or leg extension', () => {
    for (const [sure, label] of [[TODAY, 'today'], [new Set(ALL), 'every move']] as const) {
      const all = expectGuarantees(sure, `knees, ${label}`, SORE_KNEES);
      for (const [k, b] of all) if (b.ok) for (const it of b.concept.items) {
        const p = QUICK_DEPS.profile(it.id);
        expect(['lunge', 'quads isolation'], `${k}: ${it.id}`).not.toContain(p.pattern);
        if (p.pattern === 'squat') expect(p.legPress || it.id === 'Bodyweight_Squat', `${k}: ${it.id}`).toBe(true);
      }
      for (const g of Object.keys(GYMS)) {
        const at = [...all].filter(([k]) => k.startsWith(`${g} `));
        expect(at.some(([, b]) => b.ok), `${label}: nothing builds at ${g}`).toBe(true);
        expect(at.filter(([k]) => / (legs|full)$/.test(k)).every(([, b]) => (b.ok ? b.concept.items.some((it) => LEG_WORK.has(QUICK_DEPS.profile(it.id).pattern!)) : !!b.words)), `${label}: no leg work and nothing said at ${g}`).toBe(true);
      }
    }
  });

  for (const seed of [11, 29, 47])
    it(`(c) random sure sets (seed ${seed}), each holding the one before`, () => {
      const half = rng(seed * 7);
      const start = new Set([...TODAY].filter(() => half() < 0.5));
      let prev = expectGuarantees(start, `seed ${seed} start`);
      for (const [i, sure] of ladderOf(seed, start, 3).entries()) {
        const next = expectGuarantees(sure, `seed ${seed} step ${i + 1}`);
        expectNoneLost(prev, next, `seed ${seed} step ${i + 1}`);
        prev = next;
      }
    });
});
