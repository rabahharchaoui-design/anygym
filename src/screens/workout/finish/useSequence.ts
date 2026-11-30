// When the finish celebration plays (PLAN M18b): once per workout, ever (the same one claim the
// older full screen moment used, db/celebrations.ts claimBig: a reload, Back then Done, or Finish,
// Undo, Finish shows the end state at once), after the push from the workout has landed, never with
// reduced motion (one short fade, the end state at once). A tap anywhere skips to the exact end
// state. Leaving mid sequence cancels every animation and timer.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { claimCelebration } from '../../../hooks/useFinishRead';
import { afterLanding } from '../../../ui/nav';
import { FADE } from '../../../ui/motion';
import { playSequence, type Sequence } from './playSequence';

/** pending: deciding (the pieces wait hidden); play: the sequence runs; end: the end state. */
export type Phase = 'pending' | 'play' | 'end';

export const SEQUENCE_ID = 'finish-m18b';

export function useSequence(root: RefObject<HTMLElement | null>, sessionId: string, ready: boolean, reduce: boolean): { phase: Phase; skip: () => void } {
  const [phase, setPhase] = useState<Phase>('pending');
  const seq = useRef<Sequence | null>(null);
  const claim = useRef<{ id: string; mine: Promise<boolean> } | null>(null);

  useEffect(() => {
    if (!ready || phase !== 'pending') return;
    // One claim per visit, also when React runs this effect twice (StrictMode).
    if (claim.current?.id !== sessionId) claim.current = { id: sessionId, mine: claimCelebration(sessionId, SEQUENCE_ID) };
    let live = true;
    let stop = () => undefined as void;
    void claim.current.mine.then((mine) => {
      if (!live) return;
      if (!mine || reduce) {
        setPhase('end');
        // Reduced motion (SPEC 13.2): only a fade, the numbers already there.
        if (mine && reduce) root.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: (FADE as { duration: number }).duration * 1000, easing: 'ease-out' });
        return;
      }
      stop = afterLanding(() => live && setPhase('play'));
    });
    return () => {
      live = false;
      stop();
    };
  }, [ready, phase, sessionId, reduce, root]);

  useLayoutEffect(() => {
    if (phase !== 'play' || !root.current) return;
    const s = playSequence(root.current, () => setPhase('end'));
    seq.current = s;
    return () => {
      // Leaving (Done, Back) mid sequence: nothing keeps running.
      if (seq.current === s) seq.current = null;
      s.cancel();
    };
  }, [phase, root]);

  const skip = useCallback(() => {
    seq.current?.skip();
  }, []);
  return { phase, skip };
}
