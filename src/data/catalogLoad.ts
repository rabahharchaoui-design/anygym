// What the exercise catalog says about how an exercise is loaded (PLAN 1.7, 3.4): the plan exercise
// list first, else the swap ladder's facts. Undefined: the catalog does not say (the workout asks).
// The user's own answer (db/exerciseSettings) is not here on purpose: this is the catalog's word only.
import type { BarId } from '../db/types';
import type { ExerciseLoadType } from '../lib/loadTypeRule';
import { candidateBarOf, candidateLoadOf } from './patterns';
import { planExercise } from './planExercises';

export const catalogLoadOf = (id: string): ExerciseLoadType | undefined => planExercise(id)?.loadType ?? candidateLoadOf(id);

export const catalogBarOf = (id: string): BarId | undefined => planExercise(id)?.bar ?? candidateBarOf(id);
