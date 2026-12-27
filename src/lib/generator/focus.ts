// Adapter only: all allocation policy lives in lib/plan/focus.ts.
import { curateFocus, focusMuscles, normalizeFocusPicks, type FocusMove, type FocusReport } from '../plan/focus';
import { RIDERS } from '../plan/focusShare';
import { heaviestOf, isCompound, orderUnits } from '../order';
import { ONE_MOVE } from '../generatorRules';
import { allowed, beginnerRank, kindOf, makeItem, reasonOf } from './pick';
import { prescribe, setCap } from './prescribe';
import { pairUp, splitUnequalPairs, unitOf } from './pairs';
import { minutesOf } from './trim';
import type { FocusLeast } from './least';
import type { Ctx, Day, Item, Reason } from './types';

/** The most moves a day holds once focus has added to it: the base day's most (generatorRules movesFor) and up to two more where the time is long. */
const focusMaxMoves = (minutes: number | undefined): number => (minutes === undefined || minutes >= 75 ? 10 : minutes >= 60 ? 9 : 8);

/**
 * The rest a small move takes when it joins a day: on a day the trim shortened (SPEC 22 rule 6: its
 * small moves rest 60 s), the same 60 s that a small move added to a short day gets (fit.ts
 * addMoves), never longer than the day's own small moves. A day with its full rests keeps them.
 */
function smallRest(ctx: Ctx, d: Day): number {
  if (ctx.input.minutes === undefined || ctx.input.minutes >= 75) return Infinity;
  const small = d.units.flat().filter((it) => it.profile.role === 'lift' && !isCompound(it.profile) && !it.candidate.timed);
  return Math.max(60, ...small.map((it) => it.rest));
}

/** A block of small moves only (no big lift). */
const small = (u: readonly Item[]) => u.every((it) => it.profile.role === 'lift' && !isCompound(it.profile));
/** Two blocks of small moves where the last move of the first and the first move of the second have one movement pattern (the order rule's own notion of near identical): two curls, two lateral raises, done back to back. */
const twin = (a: readonly Item[], b: readonly Item[]): boolean => small(a) && small(b) && !!b[0]!.profile.pattern && a[a.length - 1]!.profile.pattern === b[0]!.profile.pattern;

/**
 * PLAN 3.6g2, spread: never two near identical small moves back to back when another move can go
 * between. Putting the focused moves first can bring two of one pattern together (two curls for a
 * biceps pick); then, whichever leaves the day with fewer such pairs: a later small move comes
 * between them, or the next big lift does (it only moves earlier, past small moves), or the small
 * move before the pair changes places with the pair's first, or a pair done in turn starts with its
 * other move. A small move never passes a big lift
 * and the big lifts keep their order, so nothing is pre-tired (SPEC 22).
 */
function apart(units: Item[][]): Item[][] {
  let out = [...units];
  const pairs = (us: Item[][]) => us.filter((u, k) => k > 0 && twin(us[k - 1]!, u)).length;
  // Again from the start after each move, and only a move that leaves fewer such pairs than before (so it ends).
  for (let moved = true; moved;) {
    moved = false;
    for (let k = 1; k < out.length && !moved; k++) {
      if (!twin(out[k - 1]!, out[k]!)) continue;
      const big = out.findIndex((u, j) => j > k && !small(u));
      const later = out.flatMap((u, j) => (j > k && (big < 0 || j <= big) ? [[...out.slice(0, k), u, ...out.slice(k, j), ...out.slice(j + 1)]] : []));
      const before = k >= 2 && small(out[k - 2]!) ? [[...out.slice(0, k - 2), out[k - 1]!, out[k - 2]!, ...out.slice(k)]] : [];
      // A pair of two small moves done in turn can also start with its other move.
      const turned = [k - 1, k].filter((j) => out[j]!.length === 2).map((j) => out.map((u, at) => (at === j ? [u[1]!, u[0]!] : u)));
      const next = [...turned, ...later, ...before].find((us) => pairs(us) < pairs(out));
      if (next) { out = next; moved = true; }
    }
  }
  return out;
}

/**
 * PLAN 3.7b: the day's heaviest lift is never in a pair (SPEC 22 rule 5). Among lifts as heavy as
 * each other (a machine day has several) the first in the day is the heaviest, and putting the
 * focused moves first can bring a paired one to the front. Then a lift just as heavy that stands
 * alone goes before that pair (it leads the day, as with no picks); with none, the pair comes apart.
 */
function unpairHeaviest(units: Item[][]): Item[][] {
  const heavy = heaviestOf(units.flat().map((it) => it.profile));
  const at = units.findIndex((u) => u.length > 1 && u.some((it) => it.profile.id === heavy?.id));
  if (!heavy || at < 0) return units;
  const lone = units.findIndex((u) => u.length === 1 && isCompound(u[0]!.profile) && !!u[0]!.profile.pattern && u[0]!.profile.load === heavy.load);
  if (lone < 0) return units.flatMap((u, k) => (k === at ? u.map((it) => [it]) : [u]));
  return [...units.slice(0, at), units[lone]!, ...units.slice(at).filter((_, k) => k + at !== lone)];
}

export function applyFocus(ctx: Ctx, days: Day[], least?: FocusLeast): FocusReport {
  const picks = normalizeFocusPicks(ctx.input.focusPicks ?? ctx.input.focus);
  if (!picks.some((p) => p !== 'balance')) return { budget: 0, spent: 0, priorities: [], days: days.map(() => []) };
  const facts = (it: Item): FocusMove => ({ id: it.id, key: it.key, sets: it.sets, hard: it.profile.role === 'lift', compound: isCompound(it.profile), recovery: it.profile.role === 'lift' ? it.profile.targets : [], ...(ctx.loveKeys.has(it.key) ? { keep: true } : {}), ...(it.profile.role === 'lift' && it.profile.pattern && ONE_MOVE.has(it.profile.pattern) ? { twin: `${it.profile.pattern} ${kindOf(it.candidate.requires)}` } : {}), ...(it.seconds ? { seconds: it.seconds[0] } : {}), ...(ctx.deps.focusFacts?.(it.id, it.profile) ?? { muscles: [...it.profile.targets], picks: (ctx.input.focus ?? []).filter((f) => f !== 'balance' && focusMuscles([f]).some((m) => it.profile.targets.includes(m))) }) });
  const candidates = days.map((d) => Object.entries(ctx.deps.data.patterns).flatMap(([pattern, ladder]) => ladder.candidates.filter((c) => allowed(ctx, c, pattern === 'core')).map((c) => {
    const it = makeItem(ctx, c, pattern as Item['pattern']);
    prescribe(ctx, it, false);
    if (!isCompound(it.profile)) it.rest = Math.min(it.rest, smallRest(ctx, d));
    return it;
  })).concat((ctx.deps.focusLifts?.() ?? []).filter((c) => allowed(ctx, c, false)).map((c) => {
    // A small arm move outside the ladders (a wrist curl): prescribed like any accessory.
    const it = makeItem(ctx, c, 'biceps');
    prescribe(ctx, it, false);
    return it;
  })).concat((ctx.deps.focusCandidates ?? []).filter((c) => allowed(ctx, c, true)).map((c) => {
    const it = makeItem(ctx, c, 'core');
    // PLAN 3.6g: a stretch of the block; lib/plan/focusServe.ts sets the rounds and the hold.
    it.sets = 1; it.seconds = [60, 60]; it.rest = 0; it.mobility = true;
    return it;
  })));
  // PLAN 3.7b: what focus adds for a brand new lifter is machines first too (the base plan's own rule, pick.ts).
  const rank = beginnerRank(ctx.input);
  if (rank) for (const [i, d] of candidates.entries()) {
    // And never a free weight move where this gym has a machine for the movement (a lower back pick adds the back
    // extension, never the deadlift; a biceps pick adds sets to the cable curl, never a barbell curl beside it).
    const onMachine = new Set(d.filter((it) => kindOf(it.candidate.requires) === 'machine').map((it) => it.pattern));
    candidates[i] = d.filter((it) => !(kindOf(it.candidate.requires) === 'free' && onMachine.has(it.pattern))).sort((a, b) => rank[kindOf(a.candidate.requires)] - rank[kindOf(b.candidate.requires)]);
  }
  const pools = days.map((d, i) => new Map([...candidates[i]!, ...d.units.flat()].map((it) => [it.id, it])));
  // Reorder and pair during every estimate too. The accepted result has exactly that same duration.
  const arranged = (moves: FocusMove[], i: number): Day => {
    const items = moves.map((m) => { const it = pools[i]!.get(m.id)!; return { ...it, sets: m.sets, ...(it.mobility && m.seconds ? { seconds: [m.seconds, m.seconds] as [number, number] } : {}) }; });
    const byId = new Map(items.map((it) => [it.id, it]));
    const used = new Set<string>();
    const old = days[i]!.units.map((u) => u.flatMap((it) => {
      const next = byId.get(it.id);
      if (next) used.add(next.id);
      return next ? [next] : [];
    })).filter((u) => u.length);
    const groups = [...splitUnequalPairs(old), ...items.filter((it) => !used.has(it.id)).map((it) => [it])].map((u) => u.filter((it) => !it.mobility)).filter((u) => u.length);
    const order = unpairHeaviest(orderUnits(groups.map(unitOf), { focus: focusMuscles(picks) }).map((u) => u.ref));
    // The stretch block is one unit at the very end of the session.
    const stretches = items.filter((it) => it.mobility);
    return { ...days[i]!, items, units: [...apart(ctx.family === 'strength' ? order : pairUp(order, items)), ...(stretches.length ? [stretches] : [])] };
  };
  // PLAN 3.6p, speed: the curation asks for the same day's time again and again; each arrangement is timed once.
  const timed = new Map<string, number>();
  const minutes = (moves: FocusMove[], i: number): number => {
    const k = `${i}|${moves.map((m) => `${m.id}:${m.sets}:${m.seconds ?? ''}`).join(',')}`;
    let n = timed.get(k);
    if (n === undefined) { n = minutesOf(arranged(moves, i)); timed.set(k, n); }
    return n;
  };
  const out = curateFocus({ picks, days: days.map((d) => d.units.flat().map(facts)), candidates: candidates.map((d) => d.map(facts)), cap: setCap(ctx), budgetMinutes: ctx.input.minutes, maxMoves: focusMaxMoves(ctx.input.minutes), fill: true, ...(least ? { least } : {}), minutes });
  for (const [i, moves] of out.days.entries()) Object.assign(days[i]!, arranged(moves, i));
  // A pick with no exercise here, while the app has some for it: said with the reason (gear, a joint, the never list, years of training).
  const known = Object.entries(ctx.deps.data.patterns).flatMap(([pattern, ladder]) => ladder.candidates.filter((c) => !c.timed || pattern === 'core').map((c) => makeItem(ctx, c, pattern as Item['pattern']))).concat((ctx.deps.focusLifts?.() ?? []).map((c) => makeItem(ctx, c, 'biceps'))).filter((it) => it.profile.role === 'lift');
  // PLAN 3.6g2: unless moves of this very plan work it as a helper muscle (rows for the lats): then that is what is said, never that it needs equipment.
  const helpers = new Set(days.flatMap((d) => d.units.flat()).flatMap((it) => (it.profile.role === 'lift' ? facts(it).also ?? [] : [])));
  for (const p of out.report.priorities) {
    if (p.state !== 'no_move') continue;
    const moves = known.filter((it) => facts(it).picks.includes(p.id)).map((it) => it.candidate);
    if (!moves.length) continue;
    const own = reasonOf(ctx, moves);
    // Something here would do, and only the machines first rule above kept it out.
    const reason: Reason = !own.why.length && rank ? { why: ['new'] } : own;
    if (reason.why.length && reason.why[0] !== 'gear') p.blocked = reason;
    if (helpers.has(p.id)) p.helped = true;
    else if (reason.why[0] === 'gear') p.gear = true;
  }
  // Focused moves go first while fresh: the pick each day's first lift trains (the highest ranked), for the day's why.
  const ranked = out.report.priorities.map((p) => p.id).filter((id) => id !== 'mobility' && !RIDERS.has(id));
  out.report.dayLead = days.map((d) => {
    const first = d.units.flat().find((it) => it.profile.role === 'lift');
    const served = first ? facts(first).picks : [];
    return ranked.find((id) => served.includes(id)) ?? null;
  });
  return out.report;
}
