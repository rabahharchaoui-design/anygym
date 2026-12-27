// The muscle map body lives on this phone (lib/bodyPref.ts), its answer on the profile (intake.units.body).
// The one place that carries it between them: the intake and a restore set the phone, a backup file takes
// the phone's choice along. You's and the map's own toggles change only the phone, and a backup never
// writes to the profile stored here: only the copy in the file says what the phone shows.
import type { Profile } from '../../db/types';
import type { BodyKind } from '../bodyArt';
import { bodyPref } from '../bodyPref';
import { isObj } from '../backupChecks';
import type { IntakeAnswers } from './funnel';

/** Only the two bodies the app draws; anything else in a file is no choice at all. */
export const bodyKind = (v: unknown): BodyKind | undefined => (v === 'male' || v === 'female' ? v : undefined);

/** The body answered becomes this phone's. No answer (or not one the app knows) leaves the phone's as it is. */
export function applyBody(answers: Pick<IntakeAnswers, 'units'> | undefined, otherwise?: BodyKind): void {
  const body = bodyKind(answers?.units?.body) ?? otherwise;
  if (body) bodyPref.set(body);
}

const canCarry = (p: Profile): boolean => isObj(p.intake?.units);

/**
 * The profiles for a backup file, with the body this phone shows now. A profile saved before the units were
 * asked has no place for it, so the file says it beside the tables (`muscleBody`) and the row stays as it is.
 * Nothing is invented: only a body picked here.
 */
export function carryBody(profiles: Profile[]): { profiles: Profile[]; muscleBody?: BodyKind } {
  if (!bodyPref.picked()) return { profiles };
  const body = bodyPref.get();
  return {
    profiles: profiles.map((p) => (canCarry(p) ? { ...p, intake: { ...p.intake, units: { ...p.intake!.units!, body } } } : p)),
    ...(profiles.some(canCarry) ? {} : { muscleBody: body }),
  };
}
