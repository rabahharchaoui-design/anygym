import { weekFraction, weekWords, type WeekCount } from '../../../lib/streak';
import { WeekDial } from '../../../ui/WeekDial';
import styles from './Sections.module.css';

/**
 * The weekly ring (docs/finish-celebration.md Sequence 3): ice blue over a titanium track, "1 of 4
 * this week" inside, "Week complete." under it when the goal is reached. Past the goal the arc
 * stays full (weekFraction) and the words come from weekWords: "3 workouts this week" and
 * "Goal of 2 met.", never "3 of 2". PLAN FIT1: 96 pt at the right of Sets and Time (FinishHero's
 * aside), so the ring is on the first screen of every phone. The fill is two clipped half rings
 * turned by transforms (the shared ui/WeekDial, also on Today since PLAN 5.1), so it animates on
 * the compositor; at rest each half simply holds its angle.
 */
export function WeekRing({ week }: { week: WeekCount }) {
  const fraction = weekFraction(week);
  const words = weekWords(week);
  const aria = words.over ? words.spoken : words.done ? `${words.done}. ${words.headline}` : words.headline;
  return (
    <section className={styles.ringSection} aria-label="This week" data-testid="finish-week">
      <div className={styles.ring} data-seq="ring" role="img" aria-label={aria}>
        <WeekDial fraction={fraction} seq />
        <span className={styles.ringInner} data-over={words.over || undefined} data-seq="ring-words" aria-hidden="true">
          {words.over ? (
            <>
              <span className={`${styles.ringCount} num`} data-testid="finish-week-count">{week.count}</span>
              <span className={styles.ringOf}>{words.beside}</span>
            </>
          ) : (
            <span className={`${styles.ringCount} num`} data-testid="finish-week-count">
              {week.count} <span className={styles.ringOf}>{words.beside}</span>
            </span>
          )}
          <span className={styles.ringLabel}>this week</span>
        </span>
      </div>
      {words.done ? (
        <p className={styles.weekDone} data-seq="ring-words" data-testid="finish-week-complete">
          {/* One text node: Safari draws a gap before a period that stands in its own ("met ."). */}
          {`${words.done}.`}
        </p>
      ) : null}
    </section>
  );
}
