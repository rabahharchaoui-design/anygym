import { useEffect, useMemo } from 'react';
import { fillFrom, type TodayWeek } from '../../lib/streak';
import { WeekDial } from '../../ui/WeekDial';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import styles from './WeekGoal.module.css';

/** The last fill Today's ring showed, so it fills on once, only when it went up (lib/streak fillFrom). */
const SEEN_KEY = 'anygym.weekRingSeen';
const readSeen = (): number | null => {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
};
const writeSeen = (fraction: number) => {
  try {
    localStorage.setItem(SEEN_KEY, String(fraction));
  } catch {
    // Private mode or a full phone: the ring still shows, it may just fill again next time.
  }
};

/**
 * PLAN 5.1 (SPEC 17): the weekly goal ring on Today. "2 of 3 this week" beside the 48 pt week ring,
 * and the streak in weeks under it once there is one ("4 week streak"); every word and the fill come
 * from lib/streak todayWeek. Not a button: SPEC 17 gives it nothing to open. VoiceOver reads one
 * sentence. `week` null: the quiet placeholder of the same size while the read finishes.
 */
export function WeekGoal({ week }: { week: TodayWeek | null }) {
  const reduced = useReducedMotionLive();
  const fraction = week?.fraction ?? 0;
  // Read once per new fill; written after it is drawn, so a second visit shows it at once.
  const ready = week !== null;
  const from = useMemo(() => (ready ? fillFrom(readSeen(), fraction) : undefined), [ready, fraction]);
  useEffect(() => {
    if (ready) writeSeen(fraction);
  }, [ready, fraction]);
  return (
    <section
      className={styles.row}
      data-testid="week-goal"
      data-loading={week ? undefined : ''}
      data-count={week?.count}
      data-goal={week?.goal}
      data-streak={week?.streak}
      data-fraction={week ? fraction : undefined}
      role={week ? 'img' : undefined}
      aria-label={week?.sentence}
      aria-hidden={week ? undefined : true}
    >
      <span className={styles.ring}>
        <WeekDial fraction={fraction} from={from} reduced={reduced} />
      </span>
      <span className={styles.words} aria-hidden="true">
        <span className={`${styles.headline} num`} data-testid="week-goal-headline">
          {week?.headline ?? ' '}
        </span>
        <span className={`${styles.detail} num`} data-testid="week-goal-detail">
          {week?.detail ?? ' '}
        </span>
      </span>
    </section>
  );
}
