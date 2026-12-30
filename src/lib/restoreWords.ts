// What a finished restore says (SPEC 9.2). Open bug Dec 11 (behavior unchanged, a decision for G):
// Merge leaves a workout that is already on the phone as it is; it now says how many that was. Every
// workout in the file is either added or already here, so that count is the file's minus the added.
import { runCount, workoutCount } from './backup';

/** TF1 decision 12: a restore brought back a run that was not finished (it waits on the Run tab, paused). */
export const RUN_BACK = 'Your unfinished run is back: open Run to resume it.';

/**
 * `run`: the restore brought back an unfinished run (RestoreResult.run). `runs`: the finished runs it
 * added (RestoreResult.runs). With either, never "Nothing new".
 */
export function restoredWords(mode: 'merge' | 'replace', added: number, inFile: number, run = false, runs = 0): string {
  const back = run ? `. ${RUN_BACK}` : '';
  if (added === 0 && runs > 0) {
    if (mode === 'replace' || inFile === 0) return `Restored ${runCount(runs)}${back}`;
    return `Restored ${runCount(runs)}. Every workout is already here.${run ? ` ${RUN_BACK}` : ''}`;
  }
  if (mode === 'merge' && added === 0) return run ? RUN_BACK : 'Nothing new. Every workout is already here.';
  const kept = mode === 'merge' ? Math.max(0, inFile - added) : 0;
  const also = kept === 1 ? '. 1 already here, left as it is' : kept > 1 ? `. ${kept} already here, left as they are` : '';
  return `Restored ${workoutCount(added)}${runs > 0 ? ` and ${runCount(runs)}` : ''}${also}${back}`;
}
