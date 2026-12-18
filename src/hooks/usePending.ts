// PLAN POL2: a read-only "is it still running" for work that already returns a promise (Finish,
// Back up, Start). `track(p)` hands back the same promise untouched: it never changes WHEN or WHAT is
// written, it only watches it settle, so an action button can show its bar (ui/BusyLabel). `forget()`
// stops showing work the screen has already called off (a Finish left while it waited, PLAN SV1).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type Pending = { busy: boolean; track: <T>(p: Promise<T>) => Promise<T>; forget: () => void };

export function usePending(): Pending {
  const [count, setCount] = useState(0);
  const alive = useRef(true);
  const round = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const track = useCallback(<T,>(p: Promise<T>): Promise<T> => {
    const mine = round.current;
    setCount((c) => c + 1);
    const done = () => {
      if (alive.current && mine === round.current) setCount((c) => Math.max(0, c - 1));
    };
    p.then(done, done);
    return p;
  }, []);
  const forget = useCallback(() => {
    round.current += 1;
    setCount(0);
  }, []);
  return useMemo(() => ({ busy: count > 0, track, forget }), [count, track, forget]);
}
