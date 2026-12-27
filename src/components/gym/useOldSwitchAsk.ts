// The one time "Check what <gym> has" for a rack the old unit switch may have put there (lib/oldUnitSwitch.ts).
// The answer is worked out once per confirmation, after the screen has drawn, and kept on this phone only
// (nothing is written to the gym). It shows from the next visit to Today, so no row ever pops in and pushes the page.
import { useEffect, useState } from 'react';
import { oldSwitchFound } from '../../db/gymCheck';
import type { Gym } from '../../db/types';
import { mayBeOldSwitch } from '../../lib/oldUnitSwitch';
import { afterLoad } from '../../ui/afterPaint';

export const OLD_SWITCH_KEY = 'anygym.oldUnitSwitch';

/** Per gym: the confirmation it was worked out for, and whether to ask. */
type Answers = Record<string, { checkedAt: number; ask: boolean }>;

function read(): Answers {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(OLD_SWITCH_KEY) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Answers) : {};
  } catch {
    return {};
  }
}

function write(gym: Gym, ask: boolean): Answers {
  const next = { ...read(), [gym.id]: { checkedAt: gym.equipmentCheckedAt!, ask } };
  try {
    localStorage.setItem(OLD_SWITCH_KEY, JSON.stringify(next));
  } catch {
    // Private mode: worked out again next time.
  }
  return next;
}

/** `ask`: show the row for this confirmed gym. `done`: Not now, never asked again for this confirmation (Looks right makes a new one). */
export function useOldSwitchAsk(gym: Gym | undefined, enabled: boolean): { ask: boolean; done: () => void } {
  const [answers, setAnswers] = useState<Answers>(read);
  const may = enabled && !!gym && mayBeOldSwitch(gym);
  const known = may && answers[gym.id]?.checkedAt === gym.equipmentCheckedAt;
  useEffect(() => {
    if (!may || known) return;
    let live = true;
    const cancel = afterLoad(() => void oldSwitchFound(gym).then((ask) => live && write(gym, ask), () => undefined));
    return () => {
      live = false;
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [may, known, gym?.id, gym?.equipmentCheckedAt]);
  return { ask: known && answers[gym!.id]!.ask === true, done: () => gym && known && setAnswers(write(gym, false)) };
}
