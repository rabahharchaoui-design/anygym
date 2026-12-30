// Quick workout's style cards and "Hit what's fresh" (PLAN 3.5b, 3.5d, 3.5g): each built by the plan
// generator's own rules and offered only when its name is true of what it holds. Pure. Moved out of
// quick.ts (code organization).
import { type BuildDeps, type BuildSpec, type StyleDef, type StyleId, buildCard, densityFor, structureOf, styleSpec } from './quickStyles';
import type { Concept, QuickDeps, QuickInput, QuickItem } from './quick';
import type { GeneratorInput } from './generator';
import { yourJoints } from './gapWords';
import { JOINT_WORD, fits, gearOf, itemsOf, mainMuscles } from './quickShow';
import { CARDIO_ITEM_MINUTES, cardioGear, cardioItem, cardioSlots } from './quickCardio';
import type { CardioMove } from './cardio';
import { withNotes } from './quickNotes';
import { heavyLift, quickMinutes } from './quickStyles';
import { type Muscle, muscleWord, patternTargets } from './order';
import { type Pattern, requiresOf, workoutIdOf } from './swap';
import { TIRED_MS, leavesOut, mainWords, muscleRestLine, restedLine, sureRest, targetsOf, trainedWithin, wordList } from './quickWhy';
import { RECENT_MS } from './quickDeck';
import { cap } from './words';
import { type LoggedWorkout, type RecoveryGroup, type RecoveryState, type TargetRecovery, lastTrainedGroups, targetRecovery } from './recovery';

/** The fresh concept's pool, big moves first; only the patterns that train no recent muscle stay. */
export const FRESH_POOL: Pattern[] = ['squat', 'hinge', 'horizontal push', 'horizontal pull', 'vertical push', 'vertical pull', 'lunge', 'glutes', 'lateral delt', 'chest isolation', 'rear delt', 'biceps', 'triceps', 'quads isolation', 'hamstrings isolation', 'calves', 'core'];
export const LEG_PATTERNS: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'glutes', 'quads isolation', 'hamstrings isolation', 'calves']);

export const BLURB: Record<StyleId, string> = {
  circuit: 'Legs, push and pull, one after another',
  pump: 'Moves in pairs, short rest',
  strength: 'Fewer moves, heavier, longer rest',
  cardioCore: 'Cardio and abs, one after another',
  mobility: 'Stretches, nothing heavy',
  armsAbs: 'Arms and abs, back to back',
  easy: 'A light day: no barbell, nothing jumpy',
};

/** The chip a card's structure earns (a style's own chip first). */
export function chipOf(style: StyleDef | null, items: readonly QuickItem[]): string {
  if (style?.chip) return style.chip;
  const st = structureOf(items);
  if (st.circuits) return 'Circuit';
  if (st.supersets) return 'Pairs';
  return 'Straight sets';
}

export const BUILD = (deps: QuickDeps): BuildDeps => ({ ...deps, requires: (id) => requiresOf(deps.data, id) });

/**
 * 3.5b round 4 (B1): muscles trained in the last 3 days rank a style card's moves, never remove them:
 * a move for one of them counts as one more soft dislike (the generator puts it after the others that
 * fit the slot, and still uses it when nothing else does). "Hit what's fresh" is the card that leaves them out.
 */
export function restedFirst(base: GeneratorInput, recent: readonly Muscle[], deps: Pick<QuickDeps, 'data' | 'profile'>): GeneratorInput {
  if (!recent.length) return base;
  const tired = new Set(recent);
  const soft: Record<string, number> = { ...base.soft };
  for (const ladder of Object.values(deps.data.patterns))
    for (const c of ladder.candidates) {
      const id = workoutIdOf(c);
      if (deps.profile(id).targets.some((m) => tired.has(m))) soft[id] = (soft[id] ?? 0) + 1;
    }
  return { ...base, soft };
}

/**
 * A style card, or null when the gym, the never list or the minutes leave too little for its name to be true.
 * `noHeavy`: built with no heavy lift at all (styleCards: only when no variant builds with one).
 */
export function styleCard(style: StyleDef, variant: StyleDef['variants'][number], input: QuickInput, deps: QuickDeps, noHeavy = false): Concept | null {
  if (style.minMinutes !== undefined && input.minutes < style.minMinutes) return null;
  const base = restedFirst(input.base, input.recent, deps);
  // PLAN 3.5j: a sure cardio warm up (and Cardio and core's finisher) takes its minutes and its place
  // in the count first; the lifts fill the rest. None approved: none, and the card is as it was.
  const slots = input.noCardio?.has(style.id) ? [] : cardioSlots(style.id, input.minutes, input, deps);
  const once = (d: QuickDeps, cardio: readonly CardioMove[]) => {
    const lead = cardio.slice(0, 1).map((m) => cardioItem(m, deps));
    const tail = cardio.slice(1).map((m) => cardioItem(m, deps));
    const spec = styleSpec(style, variant, { ...base, minutes: input.minutes }, input.minutes);
    if (cardio.length) spec.want = Math.max(3, spec.want - cardio.length);
    const b = buildCard(spec, BUILD(d), input.minutes - cardio.length * CARDIO_ITEM_MINUTES);
    if (!b) return null;
    const minutes = cardio.length ? quickMinutes([...lead, ...b.items, ...tail].map((it) => ({ ...it, name: d.name(it.id) }))) : b.minutes;
    if (!fits(minutes, input.minutes)) return null;
    // The name is true of the lifts (Cardio and core: of the whole card, cardio included).
    const named = style.id === 'cardioCore' ? [...lead, ...b.items, ...tail] : b.items;
    if (!style.honest(named.map((it) => d.profile(it.id)), b.items)) return null;
    // 3.5b round 4 (B1): a card holds G's count for the minutes; fewer is never offered as a full card
    // (Strength focus is fewer on purpose, and its 4th and 5th lifts come before extra sets).
    if (!style.maxMoves && b.items.length + cardio.length < densityFor(input.minutes).min) return null;
    return { ...b, minutes, cardio, lead, tail };
  };
  // A card the warm up leaves too little time for is offered as it was, without one.
  const tried = (d: QuickDeps) => once(d, slots) ?? (slots.length && style.id !== 'cardioCore' ? once(d, []) : null);
  const attempt = (d: QuickDeps) => tried(noHeavy ? { ...d, usable: (id) => d.usable(id) && !heavyLift(d.profile(id), requiresOf(d.data, id)) } : d);
  // 3.5d (9), 3.5g: muscles trained in the last 48 h stay out of every style card (the Full body
  // circuit and the Pairs too). A card that cannot be built without them is not offered at all.
  const trainedTired = trainedWithin(input.lastTrained, input.now ?? Date.now(), TIRED_MS);
  // PLAN H1: helpers worked in the last 48 h stay out as well, but only trained muscles are ever named.
  const tired = [...new Set([...trainedTired, ...trainedWithin(input.lastHelped, input.now ?? Date.now(), TIRED_MS)])];
  // Round 2: when every tired muscle cannot go (yesterday's chest press also tires front delts and
  // triceps, so a shoulder press would go too), the big ones go and the small helpers may stay.
  const SMALL: readonly Muscle[] = ['front delts', 'triceps', 'biceps', 'forearms'];
  const ladder = [tired, tired.filter((m) => !SMALL.includes(m))].filter((t, i, all) => t.length > 0 && (i === 0 || t.length < all[0]!.length));
  let kept: readonly Muscle[] = [];
  let built: ReturnType<typeof attempt> = null;
  for (const t of ladder) {
    const rested: QuickDeps = { ...deps, usable: (id) => deps.usable(id) && !targetsOf(deps, id).some((m) => t.includes(m)) };
    built = attempt(rested);
    if (built) {
      kept = t;
      break;
    }
  }
  if (!built && ladder.length) return null;
  built = built ?? attempt(deps);
  if (!built) return null;
  const { cardio, lead, tail } = built;
  const lifts = itemsOf(deps, built.items);
  const items = cardio.length ? withNotes([...lead, ...lifts, ...tail], deps) : lifts;
  const ids = lifts.map((it) => it.id);
  const easyOn = (input.base.easyOn ?? []).filter((j) => JOINT_WORD[j]);
  // 3.5b round 4 (M6): a pump names what it pairs ("Chest and back pairs"), never a generic line.
  const pairWords = style.id === 'pump' ? mainWords(items, deps).words : [];
  const blurb =
    style.id === 'easy' && easyOn.length
      ? `A light day, easy on ${yourJoints(easyOn, 2)}`
      : pairWords.length
        ? `${cap(wordList(pairWords))} pairs`
        : BLURB[style.id];
  const focus = mainWords(items, deps).words;
  return {
    id: style.id,
    variant: variant.key,
    variantLabel: variant.label,
    ...(focus.length ? { focus: cap(wordList(focus)) } : {}),
    title: style.title,
    // 3.5g: the why line names the muscles this card trains most, each with its own rest.
    line: muscleRestLine(items, deps, sureRest(input.lastTrained, input.lastHelped), input.now ?? Date.now()) ?? blurb,
    altLines: [...(kept.some((m) => trainedTired.includes(m)) ? [leavesOut(kept.filter((m) => trainedTired.includes(m)), input)] : []), blurb],
    items,
    minutes: built.minutes,
    over: false,
    chip: chipOf(style, items),
    effort: style.effort,
    // The warm up comes first, so does its machine.
    gear: [...cardioGear(cardio), ...gearOf(ids, deps.data, input.base.gym)],
    primary: mainMuscles(items, deps),
    ...(built.short ? { short: built.short } : {}),
    ...(newerOf(input.base) ? { newer: true } : {}),
  };
}

/**
 * Every variant of a style that builds, in order. A heavy lead keeps its full rest (SPEC 22 rule 6),
 * so with a short time or a strength goal it can leave no room for what the name needs: when no
 * variant builds with one, they are built with no heavy lift at all (a lunge leads), so a heavier
 * lift getting a sure demo never takes the style away.
 */
export function styleCards(style: StyleDef, variants: StyleDef['variants'], input: QuickInput, deps: QuickDeps): Concept[] {
  const built = (noHeavy: boolean) => variants.map((v) => styleCard(style, v, input, deps, noHeavy)).filter((c): c is Concept => c !== null);
  const cards = built(false);
  return cards.length || style.maxHeavy === undefined ? cards : built(true);
}

export const newerOf = (base: Pick<GeneratorInput, 'experience'>) => base.experience === undefined || base.experience === 'new' || base.experience === 'months' || base.experience === 'break';

/** The one plain line a short card shows (PLAN 3.5b round 2), or null. */
export function shortLine(c: Pick<Concept, 'short' | 'newer' | 'id'>): string | null {
  if (!c.short) return null;
  if (c.short === 'caps' && c.newer) return "Fewer sets while you're new";
  if (c.id === 'plan') return "All of today's plan this gym can do";
  // 3.5b round 4 (B1): never "All this gym can do" while the gym has other moves: say what ran out.
  if (c.id === 'fresh') return c.short === 'caps' ? 'As long as this style goes' : 'No more rested moves here';
  return c.short === 'caps' ? 'As long as this style goes' : 'No more moves of this kind here';
}

export const FRESH_REST: StyleDef['rest'] = { group: 60, single: 60, floor: 45, cap: 90 };

/** "Hit what's fresh": muscles with no logged sets in the last 3 days, all of them, then upper or legs only. */
export function freshCards(input: QuickInput, deps: QuickDeps): Concept[] {
  const recent = [...new Set(input.recent)];
  const logged = recent.length > 0 || Object.keys(input.lastTrained ?? {}).length > 0;
  if (!logged) return [];
  // PLAN H1: helpers worked in the last 3 days are not fresh either, but the Skips line never names them.
  const worked = [...new Set([...recent, ...trainedWithin(input.lastHelped, input.now ?? Date.now(), RECENT_MS)])];
  // Round 2 (B4): nothing on this card may light a muscle the Skips line names, on its map either.
  const blocked = new Set(worked.flatMap((m) => deps.muscleRegions?.(m) ?? []));
  // 3.5d round 3: and no move whose main muscle was worked in the last 3 days, whatever its pattern.
  const freshDeps: QuickDeps = { ...deps, usable: (id) => deps.usable(id) && !targetsOf(deps, id).some((m) => worked.includes(m)) && !(deps.litRegions?.(id) ?? []).some((r) => blocked.has(r)) };
  // The why line names only muscles truly not worked in the last 3 days (a word shared with a worked muscle, shoulders, is out too).
  const tiredWords = new Set(worked.map(muscleWord));
  const restedOnly = Object.fromEntries(Object.entries(sureRest(input.lastTrained, input.lastHelped) ?? {}).filter(([m]) => !tiredWords.has(muscleWord(m as Muscle)))) as QuickInput['lastTrained'];
  const pool = FRESH_POOL.filter((p) => !patternTargets(p).some((m) => worked.includes(m)));
  const pools = [pool, pool.filter((p) => !LEG_PATTERNS.has(p)), pool.filter((p) => LEG_PATTERNS.has(p) || p === 'core')];
  const out: Concept[] = [];
  const density = densityFor(input.minutes);
  for (const [k, ps] of pools.entries()) {
    if (ps.length < 3) continue;
    const spec: BuildSpec = {
      name: `fresh-${k}`,
      slots: ps.map((p) => ({ pattern: p })),
      shape: input.minutes <= 20 ? 'circuit' : 'pairs',
      input: { ...input.base, avoidMuscles: worked, ...(k > 0 ? { noFallback: true as const } : {}) },
      want: density.max,
      density,
      maxSets: input.base.experience === 'new' ? 3 : 4,
      rest: FRESH_REST,
    };
    const built = buildCard(spec, BUILD(freshDeps), input.minutes);
    if (!built || !fits(built.minutes, input.minutes)) continue;
    const items = itemsOf(deps, built.items);
    if (out.some((o) => o.items.length === items.length && o.items.every((x) => items.some((y) => y.id === x.id)))) continue;
    const ids = items.map((it) => it.id);
    const rested = restedLine(items, deps, restedOnly, input.now ?? Date.now(), 1);
    const skips = recent.length ? `Skips ${wordList([...new Set(recent.map(muscleWord))].slice(0, 2))} (trained ${input.recentWhen ?? 'lately'})` : null;
    out.push({
      id: 'fresh',
      title: "Hit what's fresh",
      line: rested ?? skips ?? `${cap(wordList(mainWords(items, deps).words))}: not trained in 3 days`,
      items,
      minutes: built.minutes,
      over: false,
      chip: chipOf(null, items),
      effort: 2,
      gear: gearOf(ids, deps.data, input.base.gym),
      primary: mainMuscles(items, deps),
      ...(built.short ? { short: built.short } : {}),
      ...(newerOf(input.base) ? { newer: true } : {}),
    });
  }
  return out;
}

// ---------------------------------------------------------------- target menu (PLAN Q2, SPEC 20.3)
// Replaces the 3 concept cards once the new screen reads it (PLAN Q3); until then the cards above stay
// as they are. Recovery facts come only from src/lib/recovery.

/** The eight targets, in the menu's base order. */
export const QUICK_TARGETS = ['best', 'push', 'pull', 'legs', 'chest', 'back', 'full', 'abs'] as const;
export type QuickTargetId = (typeof QUICK_TARGETS)[number];
export type TrainTargetId = Exclude<QuickTargetId, 'best'>;

export const TARGET_TITLE: Readonly<Record<QuickTargetId, string>> = { best: 'Best for today', push: 'Push', pull: 'Pull', legs: 'Legs', chest: 'Chest', back: 'Back', full: 'Full body', abs: 'Abs' };

/** Each target's primary groups: what recovery checks before calling it fresh. */
export const TARGET_GROUPS: Readonly<Record<TrainTargetId, readonly RecoveryGroup[]>> = {
  push: ['chest', 'shoulders'],
  pull: ['back'],
  legs: ['legs'],
  chest: ['chest'],
  back: ['back'],
  full: ['legs', 'chest', 'back'],
  abs: ['abs'],
};

/** The line Best for today shows with no history (it is Full body then). */
export const NO_HISTORY_LINE = 'Log a workout and I will steer you.';
/** Abs as a 5 minute toggle on any other workout. */
export const ABS_FINISHER = { label: 'Add abs finisher', minutes: 5 } as const;
/** The small link to the old picker. */
export const BUILD_MY_OWN = 'Build my own';

export type TargetEntry = {
  id: QuickTargetId;
  title: string;
  /** Best for today: the target it builds. Any other: itself. */
  builds: TrainTargetId;
  state: RecoveryState;
  /** At most 2 in the menu; Best for today never carries one. */
  recommended: boolean;
  /** "Trained today", "Trained yesterday": recent targets only, from the log. */
  fact: string | null;
  /** Recent: shown dimmed, never blocked. */
  dimmed: boolean;
  /** Best for today with no history: NO_HISTORY_LINE. Otherwise null. */
  line: string | null;
  /** The "Add abs finisher" toggle is offered (every target but Abs). */
  absFinisher: boolean;
};

export type TargetMenu = { targets: TargetEntry[]; buildMyOwn: typeof BUILD_MY_OWN };

const TRAIN_TARGETS = QUICK_TARGETS.filter((t): t is TrainTargetId => t !== 'best');

/**
 * The Quick target menu from the log: Best for today first, then the other seven in base order with
 * fresh ones up and recent ones down. Best for today builds the fresh target rested longest (never Abs
 * alone; none fresh: the one rested longest); with no history it builds Full body with NO_HISTORY_LINE.
 */
export function targetMenu(log: readonly LoggedWorkout[], now: number): TargetMenu {
  const recovery = targetRecovery(TRAIN_TARGETS.map((id) => ({ id, groups: TARGET_GROUPS[id] })), lastTrainedGroups(log, now), now);
  const entry = (r: TargetRecovery<TrainTargetId>): TargetEntry => ({
    id: r.id,
    title: TARGET_TITLE[r.id],
    builds: r.id,
    state: r.state,
    recommended: r.recommended,
    fact: r.fact,
    dimmed: r.state === 'recent',
    line: null,
    absFinisher: r.id !== 'abs',
  });
  const rest = [...recovery.filter((r) => r.state !== 'recent'), ...recovery.filter((r) => r.state === 'recent')].map(entry);
  const pick = bestPick(recovery);
  const best: TargetEntry = pick
    ? { ...entry(pick), id: 'best', title: TARGET_TITLE.best, recommended: false, dimmed: false }
    : { id: 'best', title: TARGET_TITLE.best, builds: 'full', state: 'unknown', recommended: false, fact: null, dimmed: false, line: NO_HISTORY_LINE, absFinisher: true };
  return { targets: [best, ...rest], buildMyOwn: BUILD_MY_OWN };
}

/** What Best for today builds, or null with no history. Fresh first, then the longest rested; ties keep base order. */
function bestPick(recovery: readonly TargetRecovery<TrainTargetId>[]): TargetRecovery<TrainTargetId> | null {
  const pool = recovery.filter((r) => r.id !== 'abs' && r.state !== 'unknown');
  if (!pool.length) return null;
  const rank = (r: TargetRecovery) => (r.state === 'fresh' ? 0 : 1);
  return [...pool].sort((a, b) => rank(a) - rank(b) || (a.restedMs === b.restedMs ? 0 : b.restedMs! - a.restedMs!))[0]!;
}
