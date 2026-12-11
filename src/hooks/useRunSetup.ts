// The run start screen's door to the database (PLAN 4.2): the remembered run type and goals, and
// the profile's distance unit. Changes show at once and are saved behind; a failed save keeps the
// choice for this visit. A failed read is said, with Try again (TF1 LEFT): nothing is guessed in its place.
import { useCallback, useEffect, useState } from 'react';
import { readRunSetup, saveRunSetup, type RunSetupState } from '../db/runSetup';
import type { RunSetup } from '../lib/run';

export type RunSetupHook = {
  /** Null until the saved choice is read (a few milliseconds), and while the read failed. */
  state: RunSetupState | null;
  change: (patch: Partial<RunSetup>) => void;
  /** The read failed (TF1 LEFT): the screen says so with Try again, and Start waits for `retry`. */
  failed: boolean;
  retry: () => void;
};

export function useRunSetup(): RunSetupHook {
  const [state, setState] = useState<RunSetupState | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    readRunSetup().then(
      (s) => {
        if (!alive) return;
        setFailed(false);
        setState((now) => now ?? s);
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  const change = useCallback((patch: Partial<RunSetup>) => {
    setState((s) => {
      if (!s) return s;
      const setup = { ...s.setup, ...patch };
      void saveRunSetup(setup).catch(() => undefined);
      return { ...s, setup };
    });
  }, []);
  return { state, change, failed, retry };
}
