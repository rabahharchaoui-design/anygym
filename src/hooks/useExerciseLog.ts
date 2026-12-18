// One exercise's log for its History, Charts and Records screen (PLAN 7.1), live: a new workout, an
// edit or a restore shows at once. The read is db/exerciseHistory.ts (it says what it reads).
import { readExerciseLog, type ExerciseLog, type Namer } from '../db/exerciseHistory';
import { useLive, type Live } from './useLive';

export function useExerciseLog(exerciseId: string, namer: Namer): Live<ExerciseLog> {
  // PLAN PERF1: kept for the same lift opened again (db/warmLive.ts).
  return useLive(() => readExerciseLog(exerciseId, namer), [exerciseId], { key: `lift|${exerciseId}` });
}
