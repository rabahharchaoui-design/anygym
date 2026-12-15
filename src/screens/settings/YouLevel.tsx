import { useTotalXp } from '../../hooks/useXp';
import { youLine } from '../../lib/xp';
import { exerciseNamer } from '../history/historyWords';
import styles from './YouLevel.module.css';

/**
 * PLAN 5.2: the level and all XP so far, one quiet line under the name ("Level 4 · 1,240 XP"). SPEC
 * 17 names no other place for it; Today stays as it is. Derived from the stored history (db/xp.ts)
 * on every read. The line keeps its room while it reads, so nothing under it moves; a failed read
 * leaves it empty rather than a wrong number.
 */
export function YouLevel() {
  const xp = useTotalXp(exerciseNamer);
  const text = !xp.error && xp.data !== undefined ? youLine(xp.data) : '';
  return (
    <p className={`${styles.line} num`} data-testid="you-level" aria-hidden={text ? undefined : true}>
      {text}
    </p>
  );
}
