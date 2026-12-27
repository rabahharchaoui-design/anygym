// The one place that says why a movement is missing from a plan (SPEC 15): gear the gym does not have, a joint
// to go easy on, an exercise they never want, or moves that take years of training. The generator records the
// reason with each gap (generator/pick.ts gapOf); nothing here guesses one. Pure.
import type { Gap } from './generator/types';
import type { Eased } from './intake/easePlan';
import { wordList } from './quickWhy';
import type { Pattern } from './swap';
import { list } from './words';

export const JOINT_WORD: Record<string, string> = { lower_back: 'lower back', knees: 'knees', shoulders: 'shoulders', wrists: 'wrists', neck: 'neck', hips: 'hips' };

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

/** Why their own answers leave a movement out: "you asked to go easy on your knees". */
function because(g: Gap): string {
  const one = g.why.length === 1;
  return g.why
    .map((w, i) => {
      if (w === 'easy') return `you asked to go easy on ${yourJoints(g.joints ?? [])}`;
      if (w === 'never') return `you asked never to see ${one ? 'them' : i === g.why.length - 1 ? 'the rest' : 'some of them'}`;
      return `the ${one ? 'ones that fit here' : 'rest'} take years to learn`;
    })
    .join(', and ');
}

/**
 * One sentence per reason: "No lunges or leg extensions: you asked to go easy on your knees." and "Nothing
 * here for rows: that takes gear you don't have." A movement the plan already has (`why` empty) says nothing.
 */
export function gapLines(gaps: readonly Gap[]): string[] {
  const gear = gaps.filter((g) => g.why[0] === 'gear');
  const out = gear.length ? [`Nothing here for ${names(gear, 'more', 'and')}: that takes gear you don't have.`] : [];
  const byWhy = new Map<string, Gap[]>();
  for (const g of gaps) if (g.why.length && g.why[0] !== 'gear') byWhy.set(because(g), [...(byWhy.get(because(g)) ?? []), g]);
  for (const [why, gs] of byWhy) out.push(`No ${names(gs, 'others', 'or')}: ${why}.`);
  return out;
}

const moves = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/** A shipped plan made around their joints (intake/easePlan.ts): "1 move changed and 2 left out: you asked to go easy on your knees." */
export function easedLine({ changed, left, joints }: Eased): string | null {
  if (!changed.length && !left.length) return null;
  const what = changed.length && left.length ? `${moves(changed.length)} changed and ${left.length} left out` : changed.length ? `${moves(changed.length)} changed` : `${moves(left.length)} left out`;
  return `${what}: you asked to go easy on ${yourJoints(joints)}.`;
}

/** Which moves those were: "Bodyweight Walking Lunge is now Bodyweight Squat. Nothing here stands in for Pushups." */
export const easedMoves = ({ changed, left }: Eased): string => [...changed.map((c) => `${c.from} is now ${c.to}.`), ...(left.length ? [`Nothing here stands in for ${list(left)}.`] : [])].join(' ');

/** Why a day cannot be built: the gear when that is what is missing, and always what their own answers left out. */
export function tooFewWords(day: string, moves: number, min: number, gaps: readonly Gap[]): string {
  const gear = gaps.some((g) => g.why[0] === 'gear') || gaps.every((g) => !g.why.length);
  const own = gapLines(gaps.filter((g) => g.why.length && g.why[0] !== 'gear' && (!gear || g.why[0] !== 'level')));
  return [`Not enough moves ${gear ? 'fit your equipment' : 'left'} for ${day}: ${moves} of ${min}.`, ...own].join(' ');
}
