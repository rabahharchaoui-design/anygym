// The Records part (PLAN 7.1): heaviest and most reps at a weight from the one record rule, best
// estimated strength and most lifted in a workout from the charts, each with the date it was set.
// A record the sets do not prove is not shown; none at all says so in one line.
import type { LiftHistory } from '../../../lib/liftHistory';
import { workoutDate } from '../historyWords';
import { metricText, STRENGTH_EXPLAINED } from './liftWords';
import styles from '../History.module.css';
import own from './Lift.module.css';

type Row = { id: string; what: string; value: string; when: string; note?: string };

export function LiftRecords({ h }: { h: LiftHistory }) {
  const r = h.records;
  const rows: Row[] = [];
  const when = (x: { at: number; imported?: boolean }) => (x.imported ? 'Imported, no date' : workoutDate(x.at));
  if (r.heaviest) rows.push({ id: 'heaviest', what: 'Heaviest weight', value: r.heaviest.text, when: when(r.heaviest) });
  if (r.mostReps) rows.push({ id: 'most-reps', what: 'Most reps at a weight', value: r.mostReps.text, when: when(r.mostReps) });
  if (r.strength) rows.push({ id: 'strength', what: 'Estimated strength', value: metricText('strength', r.strength.value, h.unit), when: when(r.strength), note: STRENGTH_EXPLAINED });
  if (r.lifted) rows.push({ id: 'lifted', what: 'Most lifted in a workout', value: metricText('lifted', r.lifted.value, h.unit), when: when(r.lifted) });
  return (
    <section className={styles.group} aria-labelledby="lift-records">
      <h2 id="lift-records" className={styles.groupTitle}>
        Records
      </h2>
      {rows.length === 0 ? (
        <p className={own.plain} data-testid="lift-records-none">
          No records yet. They show once a set has a weight and reps.
        </p>
      ) : (
        <ul className={styles.list}>
          {rows.map((x) => (
            <li key={x.id} className={styles.record} data-held="" data-testid={`lift-record-${x.id}`}>
              <span className={styles.rowTitle}>{x.what}</span>
              <span className={`${styles.rowCount} num`}>{x.value}</span>
              <span className={`${styles.rowSub} num`}>{x.when}</span>
              {x.note && <span className={styles.rowSub}>{x.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
