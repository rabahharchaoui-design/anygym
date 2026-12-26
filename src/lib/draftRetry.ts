// Writes the drafts once more when no store has taken them (the crash screen's Try again). Nothing
// is changed: the same rows go through the same mirror as every other write (drafts.ts).
import { draftsOnlyInMemory, writeDrafts } from './drafts';
import { memoryOf } from './draftState';
import { storage } from './draftStore';

export function retryDrafts(s = storage()): void {
  const { session } = memoryOf(s);
  if (session && draftsOnlyInMemory(s)) writeDrafts(session, new Map(), s);
}
