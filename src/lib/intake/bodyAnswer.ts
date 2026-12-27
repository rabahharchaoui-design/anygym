// The muscle map body lives on this phone (lib/bodyPref.ts), its answer on the profile (intake.units.body).
// The one place that carries it between them: the intake and a restore set the phone from the profile, a
// backup takes the phone's choice along (You's and the map's own toggles change only the phone).
import type { Profile } from '../../db/types';
import { bodyPref } from '../bodyPref';
import type { IntakeAnswers } from './funnel';

/** The body answered becomes this phone's. No answer leaves the phone's as it is. */
export function applyBody(answers: Pick<IntakeAnswers, 'units'> | undefined): void {
  if (answers?.units?.body) bodyPref.set(answers.units.body);
}

/** The profile with the body this phone shows now, so a backup never carries an older choice. Nothing is invented: only a body picked here, only where the units were answered. */
export function withPhoneBody(p: Profile): Profile {
  if (!p.intake?.units || !bodyPref.picked()) return p;
  return { ...p, intake: { ...p.intake, units: { ...p.intake.units, body: bodyPref.get() } } };
}
