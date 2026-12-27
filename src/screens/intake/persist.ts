import type { MutableRefObject } from 'react';
import { saveIntake } from '../../db/intake';
import { commitRedo, type RedoCommit } from '../../db/redoCommit';
import { bodyPref } from '../../lib/bodyPref';
import type { IntakeAnswers } from '../../lib/intake/funnel';

/** Saves the answers (profile, units, the first gym) and the muscle map body; a gym compares with `baseline`. */
export async function persistAnswers(answers: IntakeAnswers, baseline: MutableRefObject<IntakeAnswers | undefined>): Promise<void> {
  await saveIntake(answers, undefined, undefined, { start: baseline.current });
  baseline.current = answers;
  if (answers.units?.body) bodyPref.set(answers.units.body);
}

/** A redo's "Use this plan" (or Done): everything it writes, in one go, then this phone's muscle map body. */
export async function persistRedo(redo: RedoCommit) {
  const chosen = await commitRedo(redo);
  if (redo.answers.units?.body) bodyPref.set(redo.answers.units.body);
  return chosen;
}
