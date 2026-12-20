import { ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { WorkoutEarned } from '../../../db/finishEarned';
import type { Session } from '../../../db/types';
import { formatTotalCompact } from '../../../lib/load';
import { FINISH } from '../../../ui/motion';
import { setCount, workoutTitle } from '../../history/historyWords';
import { FinishStat } from './FinishStat';
import styles from './Finish.module.css';

type Props = {
  session: Session;
  earned: WorkoutEarned;
  progress?: { done: number; total: number; complete: boolean };
  started: number;
  /** The stats roll up (the sequence plays); else they are simply there. */
  counting: boolean;
  /** The confetti, bursting from the headline. */
  burst?: ReactNode;
  /** PLAN FIT1: drawn at the right of the Sets and Time row (the week ring). */
  aside?: ReactNode;
};

/**
 * The hero (docs/finish-celebration.md Sequence 2): the workout's name small, "Nice work." huge, the
 * saved line (saved first, always: "Workout saved · 3 sets" on a plan day with lifts left), then the
 * numbers: Total lifted biggest, with "+12% vs last time" on its label's row only when there is a true
 * last time (lib/vsLast), then Sets and Time side by side with the week ring at their right.
 * PLAN FIT1 (G, Dec 17): the finish screen is a glance screen, so these fit the first screen of an
 * iPhone SE with the pinned Done bar: the total is a step smaller than before (the title step, and
 * smaller on a short screen), Sets and Time share one row, and the ring sits beside them.
 */
export function FinishHero({ session, earned, progress, started, counting, burst, aside }: Props) {
  const partial = !!progress && !progress.complete;
  const time = earned.time;
  const stats: Array<{ key: string; label: string; printed: string; words?: boolean; testId: string }> = [];
  if (earned.lifted > 0) stats.push({ key: 'total', label: 'Total lifted', printed: formatTotalCompact(earned.lifted, earned.unit), testId: 'finish-total' });
  stats.push({ key: 'sets', label: earned.sets === 1 ? 'Set' : 'Sets', printed: String(earned.sets), testId: 'finish-sets' });
  // 3.6z A11, PLAN M18a: start to save; "<1 min" and "Over 4 h" are words, an unknown Time is "--".
  stats.push({ key: 'time', label: 'Time', printed: time?.words ?? '--', words: !time || time.minutes === null || time.minutes < 1, testId: 'finish-duration' });
  const vsLast =
    earned.vsLast !== null ? (
      <span className={`${styles.vsLast} num`} data-seq="vslast" data-testid="finish-vs-last">
        <ChevronUp aria-hidden="true" width={16} height={16} strokeWidth={3} />+{earned.vsLast}% vs last time
      </span>
    ) : null;
  const stat = (s: (typeof stats)[number], i: number) => (
    <FinishStat key={s.key} label={s.label} printed={s.printed} words={s.words} size={s.key === 'total' ? 'hero' : 'large'} testId={s.testId} countFrom={counting ? FINISH.statsAt + i * FINISH.statStagger : undefined} note={s.key === 'total' ? vsLast : undefined} />
  );
  const total = stats[0]!.key === 'total' ? 1 : 0;
  return (
    <header className={styles.hero}>
      <p className={styles.kicker} data-seq="kicker">
        {workoutTitle(session)}
      </p>
      <div className={styles.niceBox}>
        <h1 className={styles.nice} data-seq="hero" data-testid="finish-hero">
          Nice work.
        </h1>
        {burst}
      </div>
      <div className={styles.saved} data-seq="saved">
        <p className={styles.savedLine} data-testid="finish-title">
          {partial ? (
            <>
              Workout saved · <span className={styles.nowrap}>{setCount(earned.sets)}</span>
            </>
          ) : (
            'Workout saved'
          )}
        </p>
        {progress && progress.total > 0 ? (
          <p className={`${styles.savedLine} num`} data-testid="finish-progress">
            {progress.done} of {progress.total} {progress.total === 1 ? 'lift' : 'lifts'} finished
            {started > 0 ? ` · ${started} started` : ''}
          </p>
        ) : null}
      </div>
      <div className={styles.stats}>
        {total ? stat(stats[0]!, 0) : null}
        <div className={styles.statRow}>
          <div className={styles.pair}>{stats.slice(total).map((s, i) => stat(s, i + total))}</div>
          {aside}
        </div>
      </div>
    </header>
  );
}
