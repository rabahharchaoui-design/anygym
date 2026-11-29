import type { CSSProperties } from 'react';
import { weekFraction, type WeekCount } from '../../../lib/streak';
import { ringHalves } from '../../../ui/ringSweep';
import styles from './Sections.module.css';

/**
 * The weekly ring (docs/finish-celebration.md Sequence 3): about 160 pt, ice blue over a titanium
 * track, "1 of 4 this week" inside, "Week complete." when the goal is reached. The fill is two
 * clipped half rings turned by transforms (ui/ringSweep), so it animates on the compositor; at rest
 * each half simply holds its angle.
 */
export function WeekRing({ week }: { week: WeekCount }) {
  const fraction = weekFraction(week);
  const end = ringHalves(fraction);
  const turn = (deg: number) => ({ transform: `rotate(${deg}deg)` }) as CSSProperties;
  const words = `${week.count} of ${week.goal} this week`;
  return (
    <section className={styles.ringSection} aria-label="This week" data-testid="finish-week">
      <div className={styles.ring} data-seq="ring" role="img" aria-label={week.complete ? `Week complete. ${words}` : words}>
        <span className={styles.track} data-round="ok" />
        <span className={styles.half} data-side="right">
          <span className={styles.arc} data-side="right" data-round="ok" data-seq="ring-right" data-fraction={fraction} style={turn(end.right)} />
        </span>
        <span className={styles.half} data-side="left">
          <span className={styles.arc} data-side="left" data-round="ok" data-seq="ring-left" data-fraction={fraction} style={turn(end.left)} />
        </span>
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
