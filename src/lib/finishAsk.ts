// PLAN M19a bug 2: the question Finish asks first, if any. Pure: no Dexie, no React.
// Nothing logged: "Discard workout?" (never thrown away quietly). Working exercises with sets left
// (warm ups, stretches and the finisher are never asked about, as in the 60% rule): "Finish anyway /
// Keep going". Everything done: no question. `returned`: exercises with a row put back after another tab
// saved its set, which can be beyond the planned sets (an added set is asked about the same way).
import { hasSetsLeft, isWorkingEntry, type DoneCounts, type WorkoutEntry } from './planWorkout';

export type FinishAsk = { kind: 'empty' } | { kind: 'left'; exercises: number };

export function finishAsk(entries: readonly Pick<WorkoutEntry, 'exerciseId' | 'sets' | 'noFit' | 'warmup' | 'finisher' | 'name'>[], done: DoneCounts, logged: number, returned: ReadonlySet<string> = new Set()): FinishAsk | null {
  if (logged <= 0) return { kind: 'empty' };
  const left = new Set(entries.filter((e) => isWorkingEntry(e) && (hasSetsLeft(e, done) || returned.has(e.exerciseId))).map((e) => e.exerciseId)).size;
  return left > 0 ? { kind: 'left', exercises: left } : null;
}

/** The question's words: "1 exercise left", "3 exercises left". */
export const leftTitle = (n: number): string => `${n} ${n === 1 ? 'exercise' : 'exercises'} left`;
