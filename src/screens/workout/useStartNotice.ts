// PLAN SV5 (C): a message Start hands to the workout it opens (navigation state `notice`), shown
// once with the workout's own toast. Today and Preview use it when the time picked could not be
// applied: the workout still opens (training is never blocked), in full, and says so.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/** Shows a Start notice once (`retry`: the toast's Try again), then drops it from the history entry. */
export function useStartNotice(show: (text: string, retry?: () => void) => void, retry?: () => void): void {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const st = location.state as ({ notice?: unknown } & Record<string, unknown>) | null;
    if (typeof st?.notice !== 'string') return;
    show(st.notice, retry);
    // A reload or a way back never shows it a second time; the rest of the state stays.
    const { notice: _shown, ...rest } = st;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: rest });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);
}
