// The one place that says why a movement is missing from a plan (SPEC 15): gear the gym does not have, a joint
// to go easy on, an exercise they never want, or moves that take years of training. The generator records the
// reason with each gap (generator/pick.ts gapOf); nothing here guesses one. Pure.
import type { Gap, Reason } from './generator/types';
import type { Eased } from './intake/easePlan';
import type { Pattern } from './swap';
import { cap, list, wordList } from './words';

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

const moves = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/**
 * A shipped plan made around their answers (intake/easePlan.ts), one sentence per reason: "1 move changed and 2
 * left out: you asked to go easy on your knees. 1 move left out: you asked never to see it. Bodyweight Squat stays
 * on Day 2: nothing else fits there."
 */
export function easedLine({ changed, left, kept, joints }: Eased): string | null {
  const lines = (['easy', 'never'] as const).flatMap((why) => {
    const c = new Set(changed.filter((x) => x.why === why).map((x) => x.from)).size, l = left.filter((x) => x.why === why).length;
    if (!c && !l) return [];
    const what = c && l ? `${moves(c)} changed and ${l} left out` : c ? `${moves(c)} changed` : `${moves(l)} left out`;
    return [`${what}: ${why === 'easy' ? becauseWords({ why: ['easy'], joints }) : `you asked never to see ${c + l === 1 ? 'it' : 'them'}`}.`];
  });
  // A move they never want that a day could not do without: named, with its days.
  const on = new Map<string, string[]>();
  for (const k of kept) { const days = `Day${k.days.length > 1 ? 's' : ''} ${list(k.days.map(String))}`; on.set(days, [...(on.get(days) ?? []), k.name]); }
  for (const [days, names] of on) lines.push(`${list(names)} ${names.length > 1 || /[^s]s$/.test(names[0]!) ? 'stay' : 'stays'} on ${days}: nothing else fits there.`);
  return lines.length ? lines.join(' ') : null;
}

/** Which moves those were: "Bodyweight Walking Lunge is now Bodyweight Squat. Nothing here stands in for Pushups." */
export const easedMoves = ({ changed, left }: Eased): string => [...changed.map((c) => `${c.from} is now ${c.to}.`), ...(left.length ? [`Nothing here stands in for ${list(left.map((l) => l.name))}.`] : [])].join(' ');

/** Why a day cannot be built: the gear when that is what is missing, and always what their own answers left out. */
export function tooFewWords(day: string, moves: number, min: number, gaps: readonly Gap[]): string {
  const gear = gaps.some((g) => g.why[0] === 'gear') || gaps.every((g) => !g.why.length);
  const own = gapLines(gaps.filter((g) => g.why.length && g.why[0] !== 'gear' && (!gear || g.why[0] !== 'level')));
  return [`Not enough moves ${gear ? 'fit your equipment' : 'left'} for ${day}: ${moves} of ${min}.`, ...own].join(' ');
}
