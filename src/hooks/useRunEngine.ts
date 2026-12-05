// The screens' door to the run engine (PLAN 4.3): the live run, re-drawn whenever it changes.
import { useEffect, useSyncExternalStore } from 'react';
import { setLiveRunProbe } from '../lib/liveRunProbe';
import { runEngine, type EngineState } from './runEngine';

// PLAN 4.6c (1): an app update waits for a run that lives only in memory (its first save failed),
// and for the countdown before it (PLAN R6 3).
setLiveRunProbe(() => runEngine.get().live !== null || runEngine.countingDown());

export function useRunEngine(): EngineState {
  const state = useSyncExternalStore(runEngine.subscribe, runEngine.get);
  // A run that was going when the app closed comes back the first time anything asks.
  useEffect(() => void runEngine.restore(), []);
  return state;
}

export { runEngine };
export type { EngineState };
