// The History part (PLAN 7.1): every finished workout with this exercise, newest first: the date,
// the gym and the sets as logged, each in its own unit; warm ups and unsure sets are marked (and
// never counted anywhere). Imported workouts have no date (SPEC 17.1): last, under their own heading.
import type { HistoryEntry } from '../../../lib/liftHistory';
import { formatSet } from '../../../lib/setWords';
import { Link } from 'react-router-dom';
import { useNav } from '../../../ui/nav';
import { workoutDate } from '../historyWords';
import styles from '../History.module.css';
import own from './Lift.module.css';

function Entry({ e, title }: { e: HistoryEntry; title: string }) {
  const go = useNav();
  const to = `/history/${e.sessionId}`;
  return (
    <section className={styles.exercise} aria-label={title} data-testid="lift-session">
      <h3 className={own.sessionTitle}>
        <Link
          to={to}
          className={`${own.sessionLink} pressable`}
          onClick={(ev) => {
            ev.preventDefault();
            go(to);
          }}
        >
          {title}
        </Link>
        {e.gymName && <span className={`${styles.rowSub} ${own.gym}`}>{e.gymName}</span>}
      </h3>
      <ol className={styles.sets}>
        {e.sets.map((s, i) => (
          <li key={s.id} className={styles.set} data-testid="lift-set">
            <span className={styles.setIndex}>{i + 1}</span>
            {s.kind === 'warmup' && <span className={styles.warm}>Warm up</span>}
            {s.uncertain && <span className={styles.unsure}>Not sure</span>}
            <span className="num">{formatSet(s)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function LiftSessions({ dated, imported }: { dated: readonly HistoryEntry[]; imported: readonly HistoryEntry[] }) {
  return (
    <>
      <section className={styles.group} aria-labelledby="lift-history">
        <h2 id="lift-history" className={styles.groupTitle}>
          History
        </h2>
        {dated.length === 0 && <p className={own.plain}>No dated workouts with this lift yet.</p>}
        {dated.map((e) => (
          <Entry key={e.sessionId} e={e} title={workoutDate(e.at)} />
        ))}
      </section>
      {imported.length > 0 && (
        <section className={styles.group} aria-labelledby="lift-imported" data-testid="lift-imported">
          <h2 id="lift-imported" className={styles.groupTitle}>
            Imported, no date
          </h2>
          {imported.map((e, i) => (
            <Entry key={e.sessionId} e={e} title={`Imported workout ${i + 1}`} />
          ))}
        </section>
      )}
    </>
  );
}
