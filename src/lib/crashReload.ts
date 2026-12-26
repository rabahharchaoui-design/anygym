// The crash screen's one question (components/CrashScreen.tsx): is everything the person entered
// stored, so a reload loses nothing? The answer is lib/reloadSafe.ts, the same one the update path
// asks, plus a live run whose save failed. It always comes within the bound: no answer by then
// counts as not saved, so a hung check never lets a false "saved" through and never traps anyone.
import { retryMutations } from '../db/mutations';
import { getActiveSession } from '../db/workoutStart';
import { retryDrafts } from './draftRetry';
import { runOnlyInMemory } from './liveRunProbe';
import { WRITES_WAIT_MS } from './loadRetry';
import { safeToReload } from './reloadSafe';

export type CrashReloadDeps = { safe?: (ms: number) => Promise<boolean>; run?: () => boolean; retry?: () => Promise<unknown>; ms?: number };

/** `job`'s answer, or false when it failed or did not answer within `ms`. Never rejects. */
async function within(job: () => Promise<boolean>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), ms)));
  try {
    return await Promise.race([job(), late]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** True only when nothing would be lost by a reload now. Writes still running get until the bound to land. */
export function everythingSaved({ safe = safeToReload, run = runOnlyInMemory, ms = WRITES_WAIT_MS }: CrashReloadDeps = {}): Promise<boolean> {
  return within(async () => (await safe(ms)) && !run(), ms);
}

/** Try again: what only memory holds is written once more, then the same question is asked. */
export function saveAgain({ retry = retryPending, ...deps }: CrashReloadDeps = {}): Promise<boolean> {
  const { ms = WRITES_WAIT_MS } = deps;
  return within(async () => {
    await retry().catch(() => undefined); // the check below tells
    return everythingSaved(deps);
  }, ms);
}

/** The pending rows, then the changed sets of the workout in progress (as Try again at Finish does). A live run saves itself every few seconds. */
async function retryPending(): Promise<void> {
  retryDrafts();
  const session = await getActiveSession();
  if (session) await retryMutations(session.id);
}
