import { useEffect, useState } from 'react';
import { getActiveGym, startDb } from './bootstrap';
import { attachWarm, warmStart, type Warm } from './warmLive';
import type { Gym } from './types';

/** PLAN PERF1: the active gym kept for a screen drawn again (db/warmLive.ts; never after a write to the gyms). */
const ACTIVE: Warm = { key: 'gym.active', failSeam: false };

const RETRIES = 4;

export type ActiveGymRead = {
  /** The active gym; undefined while it loads and whenever it could not be read (never a stale one). */
  gym: Gym | undefined;
  /** The read failed (the start, after its timed retries, or the live read): say so, with Try again. */
  failed: boolean;
  /** Reads again now. */
  retry: () => void;
};

/**
 * The active gym once the database is ready, with whether reading it failed. Live: any write to the
 * gyms table (e.g. a first use answer or a switch) re-renders with the new record. Open bug TF1-reads
 * (fix-bugs-1211b, SPEC 0 and 13.1): a failed live read withdraws the gym instead of keeping the old
 * one on screen, and the next foreground or Try again reads again.
 */
export function useActiveGymRead(): ActiveGymRead {
  // PLAN PERF1: a kept read exists only once the database started (it is made after startDb).
  const [gym, setGym] = useState<Gym | undefined>(() => warmStart<Gym | undefined>(ACTIVE.key)?.data ?? undefined);
  // Bumped to run the start again after it failed (PLAN 2.0f): a few timed retries, and whenever
  // the app comes back to the front.
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    startDb().then(
      (g) => {
        if (!alive) return;
        setGym(g);
        setFailed(false);
        let stop: (() => void) | undefined;
        stop = attachWarm(ACTIVE, () => getActiveGym(), (s) => {
          if (s.error) {
            stop?.();
            stop = undefined;
            unsubscribe = undefined;
            if (!alive) return;
            setGym(undefined);
            setFailed(true);
            return;
          }
          if (alive && s.data) setGym(s.data);
        });
        unsubscribe = () => stop?.();
      },
      () => {
        if (!alive) return;
        if (attempt >= RETRIES) return setFailed(true);
        timer = setTimeout(() => alive && setAttempt((n) => n + 1), 1000 * 2 ** attempt);
      },
    );
    const visible = () => {
      if (document.visibilityState === 'visible' && !unsubscribe && alive) setAttempt((n) => n + 1);
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
      unsubscribe?.();
    };
  }, [attempt]);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { gym, failed, retry };
}

/** The active gym once the database is ready; undefined until then or if it could not be read. */
export function useActiveGym(): Gym | undefined {
  return useActiveGymRead().gym;
}
