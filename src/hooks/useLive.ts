import { useCallback, useEffect, useState } from 'react';
import { LIVE_START, retrying, subscribeLive, type LiveState } from '../lib/liveState';
import { attachWarm, dropWarm, warmStart, type Warm } from '../db/warmLive';

export type Live<T> = LiveState<T> & { retry: () => void };
export type { Warm };

/**
 * A Dexie live query. `ready` turns true after the first result, so screens can tell "still
 * loading" from "not found". A failed read sets `error` (the last good `data` is kept) and
 * `retry` starts a new subscription (PLAN 1.7f).
 *
 * PLAN PERF1: `warm` keeps the last good answer under its key after the screen goes, so the screen
 * drawn again shows it in its first frame (db/warmLive.ts: never after a write that touched it).
 * The key names the read and every input it depends on; leave it out while the read is not ready
 * to be kept (e.g. before the database is open).
 */
export function useLive<T>(query: () => Promise<T>, deps: unknown[], warm?: Warm): Live<T> {
  const key = warm?.key;
  const [state, setState] = useState<LiveState<T>>(() => (key ? warmStart<T>(key) : null) ?? LIVE_START);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const stop = warm ? attachWarm(warm, query, (next) => alive && setState(next)) : subscribeLive(query, (next) => alive && setState(next));
    return () => {
      alive = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, key, attempt]);
  const retry = useCallback(() => {
    if (key) dropWarm(key);
    setState(retrying);
    setAttempt((a) => a + 1);
  }, [key]);
  return { ...state, retry };
}
