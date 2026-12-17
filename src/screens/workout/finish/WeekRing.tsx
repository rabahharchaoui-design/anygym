import { weekFraction, type WeekCount } from '../../../lib/streak';
import { WeekDial } from '../../../ui/WeekDial';
import styles from './Sections.module.css';

/**
 * The weekly ring (docs/finish-celebration.md Sequence 3): ice blue over a titanium track, "1 of 4
 * this week" inside, "Week complete." under it when the goal is reached. PLAN FIT1: 96 pt at the
 * right of Sets and Time (FinishHero's aside), so the ring is on the first screen of every phone. The fill is two
 * clipped half rings turned by transforms (the shared ui/WeekDial, also on Today since PLAN 5.1),
 * so it animates on the compositor; at rest each half simply holds its angle.
 */
export function WeekRing({ week }: { week: WeekCount }) {
  const fraction = weekFraction(week);
  const words = `${week.count} of ${week.goal} this week`;
  return (
    <section className={styles.ringSection} aria-label="This week" data-testid="finish-week">
      <div className={styles.ring} data-seq="ring" role="img" aria-label={week.complete ? `Week complete. ${words}` : words}>
        <WeekDial fraction={fraction} seq />
        <span className={styles.ringInner} data-seq="ring-words" aria-hidden="true">
          <span className={`${styles.ringCount} num`} data-testid="finish-week-count">
            {week.count} <span className={styles.ringOf}>of {week.goal}</span>
          </span>
          <span className={styles.ringLabel}>this week</span>
        </span>
      </div>
      {week.complete ? (
        <p className={styles.weekDone} data-seq="ring-words" data-testid="finish-week-complete">
          Week complete.
        </p>
      ) : null}
    </section>
  );
}
