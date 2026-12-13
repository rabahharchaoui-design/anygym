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
 * sentence. `week` null: the empty room of the same size while the week is read (nothing jumps).
 */
/** The row's room with nothing in it while the week is read: the same height, silent to VoiceOver. */
function WeekGoalRoom() {
  return (
    <section className={styles.row} data-testid="week-goal" data-loading="" aria-hidden="true">
      {/* The empty track only, so the ring never pops in from nothing. */}
      <span className={styles.ring}>
        <WeekDial fraction={0} />
      </span>
      <span className={styles.words}>
        <span className={styles.headline}>{'\u00a0'}</span>
        <span className={styles.detail}>{'\u00a0'}</span>
      </span>
    </section>
  );
}

export function WeekGoal({ week }: { week: TodayWeek | null }) {
  return week ? <WeekRingRow week={week} /> : <WeekGoalRoom />;
}

function WeekRingRow({ week }: { week: TodayWeek }) {
  const reduced = useReducedMotionLive();
  const fraction = week.fraction;
  // Read once per new fill; written after it is drawn, so a second visit shows it at once.
  const from = useMemo(() => fillFrom(readSeen(), fraction), [fraction]);
  useEffect(() => writeSeen(fraction), [fraction]);
  return (
    <section className={styles.row} data-testid="week-goal" data-count={week.count} data-goal={week.goal} data-streak={week.streak} data-fraction={fraction} role="img" aria-label={week.sentence}>
      <span className={styles.ring}>
        <WeekDial fraction={fraction} from={from} reduced={reduced} />
      </span>
      <span className={styles.words} aria-hidden="true">
        <span className={`${styles.headline} num`} data-testid="week-goal-headline">
          {week.headline}
        </span>
        <span className={`${styles.detail} num`} data-testid="week-goal-detail">
          {week.detail ?? '\u00a0'}
        </span>
      </span>
    </section>
  );
}
