// Open bug TF1 (first offline demo): a background save as rounds. A round that ran to the end is the
// last one; one with failed files goes again later by itself (30 s, 2 min, 10 min, then every 30 min);
// one cut short (offline, the page hidden) waits for `go`; a phone with no room ends it for this visit.
// One round at a time. Nothing is remembered as saved here: every round asks the cache. Pure (timers in).
import type { WarmResult } from './photoWarm';

export const RETRY_MS = [30_000, 120_000, 600_000, 1_800_000] as const;

export interface RoundDeps {
  round: (signal: AbortSignal) => Promise<WarmResult>;
  /** The page is in use and may save now; else nothing starts until the next `go`. */
  ready: () => boolean;
  /** Runs `fn` after `ms`; returns a cancel. */
  later: (fn: () => void, ms: number) => () => void;
}

export interface Rounds {
  /** The page is in use (again): start or go on, unless done, going, or waiting to try again. `now`: do not wait (back online). */
  go: (now?: boolean) => void;
  /** Cut the round under way; `go` goes on with the rest. */
  pause: () => void;
  /** There is something else to save (another gym): start over now. */
  renew: () => void;
  stop: () => void;
}

export function warmRounds({ round, ready, later }: RoundDeps): Rounds {
  let state: 'waiting' | 'done' | 'ended' = 'waiting';
  let going: AbortController | null = null;
  let cancelRetry: (() => void) | null = null;
  let tries = 0;
  const pause = () => {
    going?.abort();
    going = null;
  };
  const noRetry = () => {
    cancelRetry?.();
    cancelRetry = null;
  };
  const start = () => {
    noRetry();
    if (!ready()) return;
    const mine = new AbortController();
    going = mine;
    const settled = (r: WarmResult | null) => {
      if (going !== mine) return;
      going = null;
      if (r?.full) state = 'ended';
      else if (r && !r.stopped && !r.failed) state = 'done';
      else if (!r || !r.stopped) {
        cancelRetry = later(() => {
          cancelRetry = null;
          start();
        }, RETRY_MS[Math.min(tries, RETRY_MS.length - 1)]!);
        tries++;
      }
    };
    round(mine.signal).then(settled, () => settled(null));
  };
  const go = (now = false) => {
    if (state !== 'waiting' || going || (cancelRetry && !now)) return;
    if (now) tries = 0;
    start();
  };
  return {
    go,
    pause,
    renew: () => {
      if (state === 'ended') return;
      state = 'waiting';
      tries = 0;
      pause();
      start();
    },
    stop: () => {
      state = 'ended';
      noRetry();
      pause();
    },
  };
}
