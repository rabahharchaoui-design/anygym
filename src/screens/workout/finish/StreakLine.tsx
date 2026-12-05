import { Flame } from 'lucide-react';
import { Icon3D } from '../../../ui/icon3d/Icon3D';
import styles from './Sections.module.css';

/**
 * The streak (docs/finish-celebration.md Sequence 5): weeks in a row reaching the weekly goal (SPEC 17,
 * never days), beside the existing flame art (the M9 goal icon goal-fat_loss) at 48 pt. Absent until
 * a first week reaches the goal: no "0".
 */
export function StreakLine({ weeks }: { weeks: number }) {
  if (!(weeks >= 1)) return null;
  return (
    <section className={styles.streak} aria-label="Streak" data-seq="streak" data-testid="finish-streak">
      <Icon3D name="goal-fat_loss" fallback={Flame} lineSize={32} className={styles.flame} />
      <p className={styles.streakWords}>
        <span className={`${styles.streakCount} num`}>{weeks}</span> <span className={styles.streakUnit}>{weeks === 1 ? 'week' : 'weeks'} in a row</span>
      </p>
    </section>
  );
}
