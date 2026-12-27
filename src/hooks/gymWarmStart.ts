// Brings in the gym's photo save (hooks/gymPhotoWarm.ts, its own file) once the plan's photos have had
// their turn. A start that could not happen (the page hidden or offline in the idle gap) waits for the
// page to be back or online; a file that could not be fetched is asked for again later, with the same
// waits as a failed photo (lib/warmRounds.ts). Once it has started it takes care of itself.
import type { WarmDeps, WarmResult } from '../lib/photoWarm';
import { warmRounds } from '../lib/warmRounds';
import { pageLeaving } from '../ui/pageLeaving';

type GymFile = Pick<typeof import('./gymPhotoWarm'), 'startGymPhotoWarm'>;

const result = (stopped: boolean): WarmResult => ({ saved: 0, kept: 0, failed: 0, stopped });

/** `go`: the plan's photos had a turn (said more than once: no matter). `stop`: for good. */
export function gymWarmStart(planUrls: readonly string[], deps: Pick<WarmDeps, 'idle' | 'online'>, load: () => Promise<GymFile> = () => import('./gymPhotoWarm')): { go: () => void; stop: () => void } {
  let asked = false;
  let stopGym: (() => void) | null = null;
  const usable = () => deps.online() && !pageLeaving() && document.visibilityState !== 'hidden';
  const rounds = warmRounds({
    ready: usable,
    round: async (signal) => {
      await deps.idle();
      if (signal.aborted || !usable()) return result(true);
      const { startGymPhotoWarm } = await load();
      if (signal.aborted) return result(true);
      stopGym = startGymPhotoWarm(planUrls);
      return result(false);
    },
    later: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
  });
  const back = () => asked && rounds.go();
  const online = () => asked && rounds.go(true);
  window.addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', online);
  return {
    go: () => {
      asked = true;
      rounds.go();
    },
    stop: () => {
      window.removeEventListener('pageshow', back);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('online', online);
      rounds.stop();
      stopGym?.();
    },
  };
}
