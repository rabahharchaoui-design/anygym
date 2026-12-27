// The one place that says why a movement is missing from a plan (SPEC 15): gear the gym does not have, a joint
// to go easy on, an exercise they never want, or moves that take years of training. The generator records the
// reason with each gap (generator/pick.ts gapOf); nothing here guesses one. Pure.
import type { Gap, Reason } from './generator/types';
import type { DayFate, Eased, EasedMove } from './intake/easePlan';
import type { Pattern } from './swap';
import { cap, list, plural, wordList } from './words';

export const JOINT_WORD: Record<string, string> = { lower_back: 'lower back', knees: 'knees', shoulders: 'shoulders', wrists: 'wrists', neck: 'neck', hips: 'hips' };

/** "knees, hips and neck": every joint, never "and more". */
export const jointList = (joints: readonly string[]): string => list(joints.map((j) => JOINT_WORD[j] ?? j));

/** "your knees", "your knees and hips": the joints on the go easy on list, wherever a reason names them. */
export const yourJoints = (joints: readonly string[], max?: number): string => `your ${wordList(joints.map((j) => JOINT_WORD[j] ?? j), max)}`;

/** What a missing pattern is, in plain words. */
const GAP_WORD: Record<Pattern, string> = {
  squat: 'squats',
  hinge: 'hip hinges',
  lunge: 'lunges',
  'horizontal push': 'presses',
  'vertical push': 'overhead presses',
  'horizontal pull': 'rows',
  'vertical pull': 'pull ups',
  'chest isolation': 'chest flies',
  'lateral delt': 'side raises',
  'rear delt': 'rear shoulder raises',
  biceps: 'curls',
  triceps: 'triceps moves',
  'quads isolation': 'leg extensions',
  'hamstrings isolation': 'leg curls',
  glutes: 'glute moves',
  calves: 'calf raises',
  core: 'core moves',
};

/** At most `max` names, the rest as one word. */
const names = (gaps: readonly Gap[], rest: string, last: string, max = 3): string => {
  const w = gaps.map((g) => GAP_WORD[g.pattern]);
  return list(w.length > max ? [...w.slice(0, max - 1), rest] : w, last);
};

/**
 * Why their own answers leave out all that fits here, for something named before it: "you asked to go easy on
 * your knees", "you asked never to see the one that fits here", "you asked to go easy on your knees, and the
 * others take years to learn". The one place these words are put together.
 */
export function becauseWords({ why, joints = [], count = {} }: Reason): string {
  if (why[0] === 'new') return 'a brand new lifter starts on machines here';
  const never = count.never ?? 2, level = count.level ?? 2;
  const easy = why.includes('easy') ? `you asked to go easy on ${yourJoints(joints, joints.length)}` : null;
  if (!why.includes('level')) {
    if (!why.includes('never')) return easy ?? '';
    return easy ? `${easy}, and never to see the ${never === 1 ? 'other one' : 'others'}` : `you asked never to see the ${never === 1 ? 'one that fits' : 'ones that fit'} here`;
  }
  const learn = level === 1 ? 'takes years to learn' : 'take years to learn';
  if (why.includes('never')) {
    const last = level === 1 ? 'the last one' : 'the rest';
    return easy ? `${easy} and never to see ${never === 1 ? 'one' : 'some'} of the others, and ${last} ${learn}` : `you asked never to see ${never === 1 ? 'one' : 'some'} of the ones that fit here, and ${last} ${learn}`;
  }
  return easy ? `${easy}, and the ${level === 1 ? 'other one' : 'others'} ${learn}` : `the ${level === 1 ? 'one that fits' : 'ones that fit'} here ${learn}`;
}

/** The same in two or three words each, for a row: "Easy on your knees · On your never list". */
export const shortReason = ({ why, joints = [], count = {} }: Reason): string =>
  cap(why.map((w) => (w === 'easy' ? `easy on ${yourJoints(joints, joints.length)}` : w === 'never' ? 'on your never list' : w === 'new' ? 'you start on machines' : `${count.level === 1 ? 'takes' : 'take'} years to learn`)).join(' · '));

/** Reasons that read the same said once, their moves counted together. */
export function byReason<T>(items: readonly T[], reason: (x: T) => Reason): Array<{ items: T[]; reason: Reason }> {
  const out = new Map<string, { items: T[]; reason: Reason }>();
  for (const x of items) {
    const r = reason(x);
    const k = `${r.why.join()}/${(r.joints ?? []).join()}`;
    const g = out.get(k);
    const sum = (w: 'never' | 'level') => (r.why.includes(w) ? { [w]: (g?.reason.count?.[w] ?? 0) + (r.count?.[w] ?? 2) } : {});
    out.set(k, { items: [...(g?.items ?? []), x], reason: { ...r, count: { ...sum('never'), ...sum('level') } } });
  }
  return [...out.values()];
}

/**
 * One sentence per reason: "No lunges or leg extensions: you asked to go easy on your knees." and "Nothing
 * here for rows: that takes gear you don't have." A movement the plan already has (`why` empty) says nothing.
 */
export function gapLines(gaps: readonly Gap[]): string[] {
  const gear = gaps.filter((g) => g.why[0] === 'gear');
  const own = byReason(gaps.filter((g) => g.why.length && g.why[0] !== 'gear'), (g) => g);
  return [...(gear.length ? [`Nothing here for ${names(gear, 'more', 'and')}: that takes gear you don't have.`] : []), ...own.map((g) => `No ${names(g.items, 'others', 'or')}: ${becauseWords(g.reason)}.`)];
}

const moves = (n: number) => plural(n, 'move', 'moves');

/** Whether a move's name reads as more than one: "Pushups stay", "Elbow Plank stays". */
const readsPlural = (name: string) => /[^s]s$/.test(name);
const onDays = (days: readonly number[]) => `on Day${days.length > 1 ? 's' : ''} ${list(days.map(String))}`;
/** Days with the same fate together, in the order they come. */
function fates(days: readonly DayFate[]): Array<DayFate & { on: number[] }> {
  const out: Array<DayFate & { on: number[] }> = [];
  for (const f of days) {
    const same = out.find((x) => x.to === f.to && x.stays === f.stays);
    if (same) same.on.push(f.day);
    else out.push({ ...f, on: [f.day] });
  }
  return out;
}
/** Replaced on every day it was on, left out on every one, staying on every one, or `mixed`: then each day is said. */
function fateOf({ days }: EasedMove): 'changed' | 'left' | 'stays' | 'mixed' {
  const kinds = [...new Set(days.map((f) => (f.stays ? 'stays' : f.to ? 'changed' : 'left')))] as Array<'changed' | 'left' | 'stays'>;
  return kinds.length === 1 ? kinds[0]! : 'mixed';
}

/**
 * A shipped plan made around their answers (intake/easePlan.ts). Moves with one fate are counted, one sentence per
 * reason: "1 move changed and 2 left out: you asked to go easy on your knees." A move that stays is named with its
 * days ("You asked never to see Pushups; they stay on Days 1 and 2 because nothing else fits there."), and a move with more than one fate is said once, day by day: "You asked never to see Elbow Plank: left out
 * on Day 1, stays on Day 2 because nothing else fits there."
 */
export function easedLine({ moves: all, joints }: Eased): string | null {
  const of = (fate: ReturnType<typeof fateOf>, why?: EasedMove['why']) => all.filter((m) => fateOf(m) === fate && (!why || m.why === why));
  const lines = (['easy', 'never'] as const).flatMap((why) => {
    const c = of('changed', why).length, l = of('left', why).length;
    if (!c && !l) return [];
    const what = c && l ? `${moves(c)} changed and ${l} left out` : c ? `${moves(c)} changed` : `${moves(l)} left out`;
    return [`${what}: ${why === 'easy' ? becauseWords({ why: ['easy'], joints }) : `you asked never to see ${c + l === 1 ? 'it' : 'them'}`}.`];
  });
  for (const m of of('mixed')) {
    const said = fates(m.days).map((f) => (f.stays ? `${readsPlural(m.name) ? 'stay' : 'stays'} ${onDays(f.on)} because nothing else fits there` : f.to ? `replaced by ${f.to} ${onDays(f.on)}` : `left out ${onDays(f.on)}`)).join(', ');
    lines.push(m.why === 'never' ? `You asked never to see ${m.name}: ${said}.` : `To go easy on ${yourJoints(joints, joints.length)}, ${m.name}: ${said}.`);
  }
  const on = new Map<string, string[]>();
  for (const m of of('stays')) { const days = onDays(m.days.map((f) => f.day)); on.set(days, [...(on.get(days) ?? []), m.name]); }
  for (const [days, names] of on) lines.push(`You asked never to see ${list(names)}; ${names.length > 1 || readsPlural(names[0]!) ? 'they stay' : 'it stays'} ${days} because nothing else fits there.`);
  return lines.length ? lines.join(' ') : null;
}

/**
 * Which moves those were: "Bodyweight Walking Lunge is now Bodyweight Squat. Nothing here stands in for Pushups."
 * A move that stays, or whose days differ, is told in full by easedLine and never again here.
 */
export function easedMoves({ moves: all }: Eased): string {
  const now = all.filter((m) => fateOf(m) === 'changed').map((m) => {
    const f = fates(m.days);
    return `${m.name} ${readsPlural(m.name) ? 'are' : 'is'} now ${f.length === 1 ? f[0]!.to : list(f.map((x) => `${x.to} ${onDays(x.on)}`))}.`;
  });
  const left = all.filter((m) => fateOf(m) === 'left').map((m) => m.name);
  return [...now, ...(left.length ? [`Nothing here stands in for ${list(left)}.`] : [])].join(' ');
}

/** Why a day cannot be built: the gear when that is what is missing, and always what their own answers left out. */
export function tooFewWords(day: string, moves: number, min: number, gaps: readonly Gap[]): string {
  const gear = gaps.some((g) => g.why[0] === 'gear') || gaps.every((g) => !g.why.length);
  const own = gapLines(gaps.filter((g) => g.why.length && g.why[0] !== 'gear' && (!gear || g.why[0] !== 'level')));
  return [`Not enough moves ${gear ? 'fit your equipment' : 'left'} for ${day}: ${moves} of ${min}.`, ...own].join(' ');
}
