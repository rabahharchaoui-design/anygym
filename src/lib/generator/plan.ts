// Builds the whole plan, or says plainly which day cannot be built here.
import { tooFewWords } from '../gapWords';
import { keysOf, loveKeysOf, neverRule } from '../neverList';
import { heaviestOf, orderUnits, type Muscle } from '../order';
import { normalizeFocusPicks } from '../plan/focus';
import { focusDayLine } from '../plan/focusWords';
import { workoutIdOf, type Pattern } from '../swap';
import { FAMILY_OF, MIN_MOVES, movesFor, PRESCRIPTION, splitFor, type Slot } from '../generatorRules';
import { contextOf } from './context';
import { addMoves, densify, fillUp } from './fit';
import { WARM_UP_SEC, finisherFor, warmUpFor } from './finisher';
import { applyFocus } from './focus';
import { focusLeast } from './least';
import { remembered } from './memo';
import { pairUp, splitUnequalPairs, unitOf } from './pairs';
import { fill, gapOf } from './pick';
import { alsoChanges, prescribe } from './prescribe';
import { GYM_TYPE, hashText, rawBlock } from './raw';
import { minutesOf, trim } from './trim';
import { GENERATOR_VERSION, type Applied, type Day, type GeneratorDeps, type GeneratorInput, type GeneratorResult, type Item, type RawDay, type RawPlan, type RawSingle } from './types';

/** Builds the plan, or says plainly which day cannot be built here. The same answers are built once (memo.ts). */
export function generatePlan(input: GeneratorInput, deps: GeneratorDeps): GeneratorResult {
  return remembered(input, deps, () => buildPlan(input, deps));
}

function buildPlan(input: GeneratorInput, deps: GeneratorDeps): GeneratorResult {
  const daysPerWeek = input.days !== undefined && Number.isInteger(input.days) && input.days >= 2 && input.days <= 6 ? input.days : 3;
  const key = (id: string) => deps.data.sameAs(id);
  const ctx = contextOf(input, deps);
  const { main, also } = ctx;
  const split = splitFor(daysPerWeek);
  const want = movesFor(input.minutes);
  const gaps = new Set<Pattern>();

  const days: Day[] = [];
  const templates: Slot[][] = [];
  for (const t of split.days) {
    templates.push(t.slots);
    const dayKeys = new Set<string>();
    const items: Item[] = [];
    for (const slot of t.slots) {
      if (items.length >= want) break;
      const it = fill(ctx, slot, dayKeys, new Set(items.map((x) => x.pattern)));
      if (it) items.push(it);
      else gaps.add(slot.pattern);
    }
    if (items.length < MIN_MOVES) {
      const gapWhy = [...gaps].map((p) => gapOf(ctx, p));
      return { ok: false, reason: tooFewWords(t.name, items.length, MIN_MOVES, gapWhy), dayName: t.name, moves: items.length, gaps: [...gaps], gapWhy };
    }
    // The day's heaviest lift comes first (SPEC 22 rule 1): an Also strength goal trains it heavy.
    const lead = heaviestOf(items.map((it) => it.profile));
    for (const it of items) prescribe(ctx, it, it.profile.id === lead?.id);
    days.push({ name: t.name, items, units: [] });
  }


  // The days are first built exactly as with no picks (no focus order): what focus then adds is
  // counted against them, so "extra" always means above the same answers with no picks. applyFocus
  // puts the focused moves earlier.
  const focusMuscles: Muscle[] = [];
  const finisher = finisherFor(ctx);
  const warmUp = warmUpFor(ctx, finisher);
  const strength = FAMILY_OF[main] === 'strength';
  for (const [i, d] of days.entries()) {
    const ordered = orderUnits(d.items.map((it) => unitOf([it])), { focus: focusMuscles }).map((u) => u.ref);
    d.units = strength ? ordered : pairUp(ordered, d.items);
    if (finisher) d.finisher = finisher;
    if (warmUp) d.warmUp = warmUp;
    trim(d, input.minutes, !strength, strength ? undefined : PRESCRIPTION[ctx.family].compoundRest);
    d.units = splitUnequalPairs(d.units);
    if (!strength) d.units = pairUp(d.units, d.items);
    addMoves(ctx, d, templates[i]!, input.minutes);
    if (!strength) densify(ctx, d, templates[i]!, input.minutes);
    fillUp(ctx, d, input.minutes);
  }

  // PLAN 3.6g2, more buys more: never fewer stretch minutes, or fewer sets for a single pick, than the same answers get with a day or minutes fewer.
  const focusReport = applyFocus(ctx, days, focusLeast(input, deps, normalizeFocusPicks(input.focusPicks ?? input.focus), (smaller) => generatePlan(smaller, deps)));
  // Each day's why: what that day adds for the picks (words from lib/plan/focusWords.ts, data from the report).
  focusReport.days = days.map((_, i) => { const line = focusDayLine(focusReport.dayExtra?.[i], focusReport.dayLead?.[i]); return line ? [line] : []; });
  const kept = days.flatMap((d) => d.units.flat());
  // Compatibility for older consumers; detailed reporting always uses the final recount.
  const focus: Applied['focus'] = (input.focus ?? []).filter((id) => id !== 'balance').flatMap((id) => {
    const p = focusReport.priorities.find((p) => p.id === id);
    return p && p.extra >= 2 ? [{ id, sets: p.extra }] : [];
  });
  const focusMissed = (input.focus ?? []).filter((id) => id !== 'balance' && !focus.some((f) => f.id === id));
  const keptKeys = new Set(kept.map((it) => it.key));
  const loved = (input.love ?? []).filter((id) => loveKeysOf(deps.data, id).some((k) => keptKeys.has(k) && ctx.loveKeys.has(k)));
  const never = neverRule(deps.data, input.never);
  const lovedNever = (input.love ?? []).filter((id) => !loved.includes(id) && loveKeysOf(deps.data, id).every(never));
  const lovedMissed = (input.love ?? []).filter((id) => !loved.includes(id) && !lovedNever.includes(id));
  const ladderKeys = new Set(Object.values(deps.data.patterns).flatMap((l) => l.candidates.map((c) => key(workoutIdOf(c)))));
  const minutes = days.map(minutesOf);
  const level = input.experience === 'new' || input.experience === 'months' ? 'beginner' : 'intermediate';

  const rawDays: RawDay[] = days.map((d, i) => {
    const head: RawSingle[] = d.warmUp ? [{ type: 'single', exercise: deps.name(d.warmUp), id: d.warmUp, seconds: [WARM_UP_SEC, WARM_UP_SEC], sets: 1, restSec: 0, warmup: true }] : [];
    const out: RawDay = { n: i + 1, name: d.name, blocks: [...head, ...d.units.map((u) => rawBlock(ctx, u))], ...(focusReport.days[i]?.length ? { focusWhy: focusReport.days[i]! } : {}) };
    if (d.finisher) out.finisher = d.finisher;
    return out;
  });
  const gymType = input.meta?.gymType ?? input.gymType ?? (input.place ? GYM_TYPE[input.place] : 'full');
  const body = { generator: GENERATOR_VERSION, picks: normalizeFocusPicks(input.focusPicks ?? input.focus), scheduleStyle: input.scheduleStyle, focusReport, daysPerWeek, goal: ctx.family, level, gymType, days: rawDays };
  const plan: RawPlan = {
    id: input.meta?.id ?? `mine-${hashText(JSON.stringify(body))}`,
    name: input.meta?.name ?? `${daysPerWeek} Day ${split.name}`,
    summary: input.meta?.summary ?? `Built from your answers: ${daysPerWeek} days a week, ${split.name.toLowerCase()}.`,
    gymType,
    goal: ctx.family,
    level,
    daysPerWeek,
    source: 'Generated from movement patterns',
    generator: GENERATOR_VERSION,
    ...(focusReport.priorities.length ? { focusReport } : {}),
    ...(input.scheduleStyle ? { scheduleStyle: input.scheduleStyle } : {}),
    progressionMode: 'double',
    days: rawDays,
  };
  const timed = input.minutes !== undefined && input.minutes < 75;
  return {
    ok: true,
    plan,
    applied: {
      focusReport,
      main,
      also,
      alsoUsed: alsoChanges(ctx, finisher),
      focus,
      focusMissed,
      loved,
      lovedMissed,
      ...(lovedNever.length ? { lovedNever } : {}),
      never: (input.never ?? []).filter((id) => keysOf(deps.data, id).some((k) => ladderKeys.has(k))).length,
      easyOn: (input.easyOn ?? []).filter((j) => j !== 'none'),
      gaps: [...gaps],
      gapWhy: [...gaps].map((p) => gapOf(ctx, p)),
      finisher: finisher?.name ?? null,
      ...(warmUp ? { warmUp: deps.name(warmUp) } : {}),
      minutes,
      over: timed && minutes.some((m) => m > input.minutes!),
      ...(timed && main === 'strength' && days.some((d) => d.units.length < 5) ? { restKept: true } : {}),
    },
  };
}
