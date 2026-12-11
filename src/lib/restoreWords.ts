// What a finished restore says (SPEC 9.2). Open bug Dec 11 (behavior unchanged, a decision for G):
// Merge leaves a workout that is already on the phone as it is; it now says how many that was. Every
// workout in the file is either added or already here, so that count is the file's minus the added.
import { workoutCount } from './backup';

export function restoredWords(mode: 'merge' | 'replace', added: number, inFile: number): string {
  if (mode === 'merge' && added === 0) return 'Nothing new. Every workout is already here.';
  const kept = mode === 'merge' ? Math.max(0, inFile - added) : 0;
  const also = kept === 1 ? '. 1 already here, left as it is' : kept > 1 ? `. ${kept} already here, left as they are` : '';
  return `Restored ${workoutCount(added)}${also}`;
}
