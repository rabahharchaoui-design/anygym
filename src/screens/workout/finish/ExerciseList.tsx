import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import type { Session, WorkoutSet } from '../../../db/types';
import { bestCountedSetOf } from '../../../lib/records';
import { bestSetLine, formatSession, sameSets } from '../../../lib/setWords';
import { exerciseNamer } from '../../history/historyWords';
import styles from './Exercises.module.css';

type Props = { session: Session; sets: WorkoutSet[]; plannedOf: (id: string) => number | undefined };

/**
 * Each exercise of the workout with its best set (SPEC 21.1), under the celebration, collapsible
 * (docs/finish-celebration.md Sequence 7).
 * PLAN FIT1 (G, Dec 17; orchestrator decision, SPEC 17.2 to follow): CLOSED by default. The finish
 * screen is a glance screen that fits one screen with no scroll, and an open list of six lifts cannot
 * fit an iPhone SE. The rows stay in the page while closed (hidden), so the header's aria-controls
 * always points at them; one tap on the header shows them.
 */
export function ExerciseList({ session, sets, plannedOf }: Props) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const name = exerciseNamer(session);
  const ids = [...new Set([...(session.exerciseIds ?? []), ...sets.map((x) => x.exerciseId)])];
  const rows = ids.flatMap((id) => {
    // TF1 D: the best of the same sets the row counts (warm ups out, drop sets in).
    const best = bestCountedSetOf(sets.filter((x) => x.exerciseId === id));
    return best ? [{ id, best }] : [];
  });
  if (!rows.length) return null;
  return (
    <section className={styles.exercises} aria-label="Exercises" data-seq="rest">
      <button type="button" className={`${styles.listToggle} pressable`} aria-expanded={open} aria-controls={listId} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} data-testid="finish-exercises-toggle">
        <span className={styles.sectionLabel}>Exercises</span>
        <span className={`${styles.listCount} num`}>{rows.length}</span>
        <ChevronDown className={styles.listChevron} data-open={open || undefined} aria-hidden="true" width={20} height={20} strokeWidth={2.5} />
      </button>
      <ul className={styles.exerciseList} id={listId} hidden={!open}>
        {rows.map((r) => {
          // A plan exercise with sets left says so ("1 of 4 sets"): done means every set.
          const planned = plannedOf(r.id);
          const work = sets.filter((x) => x.exerciseId === r.id && x.kind !== 'warmup');
          const count = work.length;
          const loaded = work.flatMap((x) => (x.load ? [{ reps: x.reps, seconds: x.seconds, load: x.load }] : []));
          const short = !!planned && count < planned;
          // Every set the same (gate B1): the one session wording, "4 sets × 8 at 45 lb".
          const uniform = loaded.length === count && sameSets(loaded) && !short;
          return (
            <li key={r.id} className={styles.exerciseRow} data-testid="finish-exercise">
              <span className={styles.exerciseName}>
                <span className={styles.exerciseTitle} data-testid="finish-exercise-name">
                  {name(r.id)}
                </span>
                {short ? (
                  <span className={`${styles.exerciseLeft} num`} data-testid="finish-sets-left">
                    {count} of {planned} sets
                  </span>
                ) : null}
              </span>
              <span className={`${styles.exerciseBest} num`}>{uniform ? formatSession(loaded) : bestSetLine(count, r.best, !short)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
