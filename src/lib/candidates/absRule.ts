// When the source's "abdominals" is a sure "Abs" (SPEC 4.5 keeps abs and obliques apart; the source
// has only one word for both). Judged from the move's own name and steps. Pure.
import type { SourceExercise } from './types';

type Words = Pick<SourceExercise, 'name' | 'instructions'>;

/** Names of abs movements: the trunk or the legs curl or lift, a rollout, a plank. */
const ABS_NAME = /\bcrunch(es)?\b|\bsit[\s-]?ups?\b|\bleg raises?\b|\broll[\s-]?outs?\b|\bplanks?\b/i;
/** The steps work the abs by name, never a tip to only keep them tight. */
const ABS_NAMED = /\b(using|squeez\w+|contract\w*)\b[^.]*\babs\b/i;
/** The same movements in the steps, or the abs worked by name. */
const ABS_STEPS: readonly RegExp[] = [
  /\bcrunch(es|ing)?\b/i,
  /\bflex(ing)?\b[^.]*\bspine\b/i,
  /\bcurl(ing)?\b[^.]*\b(up|torso|upper body)\b/i,
  /\blift your torso\b/i,
  /\b(raise|lift) your legs\b/i,
  /\b(bring|pull|tuck)(ing)?\b[^.]*\b(knees?|thighs)\b[^.]*\b(in|into|towards?)\b/i,
  ABS_NAMED,
];

/** The candidate's own words that show an abs movement; null: its source "abdominals" is not a sure "Abs". */
export function absEvidence(c: Words): string | null {
  const steps = c.instructions.join(' ');
  return ABS_NAME.exec(c.name)?.[0] ?? ABS_STEPS.map((re) => re.exec(steps)?.[0]).find((m) => m !== undefined) ?? null;
}

/** The trunk crunches to one side, twists, or brings an elbow across to a knee, each within one sentence. */
const SIDED: readonly RegExp[] = [
  /\bcrunch(es|ing)?\b[^.]*\bto (the|your|one|each) (right |left )?side\b/i,
  /\b(rotat|twist)(e|es|ing)?\b[^.]*\b(torso|trunk|upper body|waist)\b/i,
  /\b(right|left|opposite) elbow\b[^.]*\b(right|left|opposite) knee\b/i,
];

/**
 * A crunch to one side or with a twist whose steps never name the abs: the obliques share the work and
 * nothing says which leads, so its source "abdominals" is not a sure "Abs".
 */
export function sidedWithoutAbs(c: Words): boolean {
  const steps = c.instructions.join(' ');
  return SIDED.some((re) => re.test(steps)) && !ABS_NAMED.test(steps);
}
