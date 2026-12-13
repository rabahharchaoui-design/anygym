// PLAN G1b: "Not now" on Today's "Check what <gym> has" row hides it until the next day. Kept on this
// phone only (localStorage): nothing is written to the gym or the database (PLAN G1c: Not now saves nothing).
import { useCallback, useState } from 'react';
import { dayKey } from '../../lib/dayKey';
import { parseCheckLater, type CheckLater } from '../../lib/gymCheckRow';

export const CHECK_LATER_KEY = 'anygym.gymCheckLater';

function read(): CheckLater | null {
  try {
    return parseCheckLater(localStorage.getItem(CHECK_LATER_KEY));
  } catch {
    return null;
  }
}

export function useCheckLater(): { later: CheckLater | null; today: string; snooze: (gymId: string) => void } {
  const [later, setLater] = useState<CheckLater | null>(read);
  const today = dayKey(new Date());
  const snooze = useCallback((gymId: string) => {
    const next = { gymId, day: dayKey(new Date()) };
    setLater(next);
    try {
      localStorage.setItem(CHECK_LATER_KEY, JSON.stringify(next));
    } catch {
      // Private mode: hidden for this visit only.
    }
  }, []);
  return { later, today, snooze };
}
