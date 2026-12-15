// PLAN 5.2: the finish screen's XP. The read is its own (hooks/useXp): it never blocks Finish (which
// has already saved) and a failed read only leaves the XP section out, the saved stats stay. The
// celebration waits a moment for it, so the XP takes part in the sequence; past XP_WAIT_MS it goes
// without it and the section simply arrives when the read does.
// The level up is the BIG tier (PLAN 3.6b), shown only on the visit where the celebration plays:
// that is once per workout, ever (useSequence's one claim; a reload, a second visit, Finish then
// Undo then Finish, or a restored backup on this phone show the end state), never with reduced
// motion. So nothing new is stored for it.
import { useEffect, useRef, useState } from 'react';
import { useWorkoutXp } from '../../../hooks/useXp';
import { levelUpMoment } from '../../../lib/xp';
import { exerciseNamer } from '../../history/historyWords';
import type { Phase } from './useSequence';

/** How long the celebration waits for the XP read before it starts without it. */
export const XP_WAIT_MS = 400;

export function useFinishXp(sessionId: string) {
  const read = useWorkoutXp(sessionId, exerciseNamer);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(true), XP_WAIT_MS);
    return () => window.clearTimeout(id);
  }, []);
  const xp = read.error ? null : (read.data ?? null);
  return { xp, settled: read.ready || !!read.error || waited };
}

/** The level up's full screen moment for this visit, or null. */
export function useLevelBig(sessionId: string, phase: Phase, levelUp: number | null | undefined) {
  const played = useRef(false);
  if (phase === 'play') played.current = true;
  const [done, setDone] = useState(false);
  const big = !done && phase === 'end' && played.current && levelUp ? levelUpMoment(`workout:${sessionId}`, levelUp) : null;
  return { big, onDone: () => setDone(true) };
}
