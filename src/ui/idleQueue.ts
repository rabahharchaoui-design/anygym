// PLAN PERF1 (D): quiet background jobs (fetching a screen's file ahead of its first tap), one at a
// time, each only once the page has loaded (its load event), after a painted frame and in idle time,
// and never while `busy()` says the person is in the middle of something (a workout set being logged,
// the run screen, a screen change sliding), nor while the phone is offline (a fetch then only fails
// and logs an error; the screen asks for its own file when it opens): then it waits and looks again later.
import { afterLoad } from './afterPaint';

/** How long a job waits before looking again when the app was busy. */
const BUSY_RETRY_MS = 2000;
/** Idle time is waited for at most this long (Safari has no requestIdleCallback: a short timer). */
const IDLE_MAX_MS = 1000;

/** A failed warm-up is tried this many times in all. */
export const MAX_TRIES = 3;

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

type IdleWindow = { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };

function whenIdle(fn: () => void): void {
  const ric = (globalThis as IdleWindow).requestIdleCallback;
  if (typeof ric === 'function') ric(fn, { timeout: IDLE_MAX_MS });
  else setTimeout(fn, 200);
}

export type IdleQueue = {
  /** Adds jobs by name (a name already done or waiting is left as it is); `first` puts them at the front. A job that rejects or resolves false failed and is tried again later. */
  add: (jobs: ReadonlyArray<readonly [string, () => Promise<unknown>]>, first?: boolean) => void;
};

export function idleQueue(busy: () => boolean): IdleQueue {
  const waiting: Array<readonly [string, () => Promise<unknown>]> = [];
  const known = new Set<string>();
  const attempts = new Map<string, number>();
  let running = false;
  const pump = () => {
    if (running || !waiting.length) return;
    running = true;
    afterLoad(() =>
      whenIdle(() => {
        if (busy() || offline()) {
          running = false;
          setTimeout(pump, BUSY_RETRY_MS);
          return;
        }
        const entry = waiting.shift()!;
        // A warm-up that fails (the phone went offline while it was on its way) fails quietly: it
        // goes to the back of the queue and is tried again later (never while offline), at most
        // MAX_TRIES times in all. The screen still asks for its own file when it opens.
        const failed = () => {
          const tries = (attempts.get(entry[0]) ?? 0) + 1;
          attempts.set(entry[0], tries);
          if (tries < MAX_TRIES) waiting.push(entry);
        };
        void entry[1]()
          .then((done) => {
            if (done === false) failed();
          }, failed)
          .finally(() => {
            running = false;
            pump();
          });
      }),
    );
  };
  return {
    add(jobs, first = false) {
      const fresh = jobs.filter(([name]) => !known.has(name));
      if (first) {
        // Already waiting: moved to the front too.
        const names = new Set(jobs.map(([name]) => name));
        const moved = waiting.filter(([name]) => names.has(name));
        const rest = waiting.filter(([name]) => !names.has(name));
        waiting.splice(0, waiting.length, ...fresh, ...moved, ...rest);
      } else waiting.push(...fresh);
      fresh.forEach(([name]) => known.add(name));
      pump();
    },
  };
}
