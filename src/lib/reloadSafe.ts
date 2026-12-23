// TF1: may the page reload into a new version now without losing anything the user entered? Asked
// by Try again on a screen that could not open after a takeover (components/LazyScreen.tsx).
// 1. Every workout write running now has landed (the app's log queue: Log set, Edit set, set type),
//    none failed, within the bound (first follow-up, Codex bug hunt Dec 23 23:36, item 3).
// 2. No change that failed EARLIER is left only in memory (Codex bug hunt Dec 24 03:06, item 1): an
//    Edit set or set type change no store took is never waited for (it cannot land by waiting; it
//    needs a Save again, Try again at Finish, or Finish without it). A drafts row whose localStorage
//    copy was refused is waited for while its IndexedDB copy is written, until the bound.
// A failure some store did take (a journaled change, a submitted row in the drafts copy) comes back
// after the reload exactly as after an app kill, so it never holds the reload.
import { changesOnlyInMemory } from '../db/mutations';
import { draftsOnlyInMemory } from './drafts';
import { logQueue, type LogQueue } from './logQueue';

export type ReloadDeps = { queue?: Pick<LogQueue, 'allLanded'>; changes?: () => boolean; drafts?: () => boolean };

const STEP_MS = 50;

/** True when nothing would be lost by a reload now; false (keep the page) otherwise. Never rejects. */
export async function safeToReload(ms: number, deps: ReloadDeps = {}): Promise<boolean> {
  const { queue = logQueue, changes = changesOnlyInMemory, drafts = () => draftsOnlyInMemory() } = deps;
  const end = Date.now() + ms;
  try {
    if (!(await queue.allLanded(ms))) return false;
    for (;;) {
      if (changes()) return false;
      if (!drafts()) return true;
      if (Date.now() + STEP_MS > end) return false;
      await new Promise((r) => setTimeout(r, STEP_MS));
    }
  } catch {
    return false;
  }
}
