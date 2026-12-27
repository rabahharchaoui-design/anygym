// Issue 21: a gym restored from a backup before the questions were answered IS the place. Its kind, kit,
// dumbbells and weight unit stand in for the answers, those questions are never asked, and the plan and
// the reveal's words come from what it really has. Pure; which gym that is: db/intake.ts keptGym.
import { CORE_EQUIPMENT_IDS, type Gym } from '../../db/types';
import { nextScreen, visibleScreens, type FunnelState, type IntakeAnswers } from './funnel';
import { kitPlaceOf, placeOfGym } from './gymPlace';
import type { PlaceAnswer } from './options';
import { phoneLocale, unitsForLocale } from './region';

/** The place, kit and dumbbells of a gym as the intake's answers. A gym that does not say its place leaves it out. */
export function gymAnswers(gym: Gym): Pick<IntakeAnswers, 'place' | 'equipmentFor' | 'equipment' | 'dumbbellRange'> {
  const place = placeOfGym(gym);
  return {
    ...(place ? { place } : {}),
    equipmentFor: kitPlaceOf(gym),
    equipment: [...gym.equipment],
    ...(gym.dumbbellRange ? { dumbbellRange: { ...gym.dumbbellRange } } : {}),
  };
}

/** The answers with everything the gym knows taken from it, whatever was answered before. */
export function withKeptGym(a: IntakeAnswers, gym: Gym): IntakeAnswers {
  const next: IntakeAnswers = { ...a };
  delete next.place;
  delete next.dumbbellRange;
  return { ...next, ...gymAnswers(gym), units: { ...(a.units ?? unitsForLocale(phoneLocale())), weight: gym.unit }, gymKept: true };
}

/** The questions with the gym in place: one that is no longer asked gives way to the next that is. */
export function keepGymIn(state: FunnelState, gym: Gym): FunnelState {
  const answers = withKeptGym(state.answers, gym);
  if (visibleScreens(answers).includes(state.step)) return { step: state.step, answers };
  return { step: nextScreen('minutes', answers), answers };
}

/** The gym in place is gone again (another restore, of a file with no gym): its place, kit and dumbbells go with it. */
export function releaseGym(state: FunnelState): FunnelState {
  if (!state.answers.gymKept) return state;
  const answers = { ...state.answers };
  for (const key of ['gymKept', 'place', 'equipmentFor', 'equipment', 'dumbbellRange'] as const) delete answers[key];
  return { ...state, answers };
}

/** Every piece of the core list is on: the only gym from a backup the app may call a full gym. */
const wholeKit = (a: IntakeAnswers): boolean => CORE_EQUIPMENT_IDS.every((id) => a.equipment?.includes(id));

/** The place the words may name: a gym from a backup is a "full gym" only while it has everything one has. */
export function saidPlace(a: IntakeAnswers): PlaceAnswer | undefined {
  if (a.gymKept && (a.place === 'full' || a.place === 'mix') && !wholeKit(a)) return undefined;
  return a.place;
}
