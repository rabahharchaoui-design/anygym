import { Navigate, useParams } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Skeleton } from '../../ui/Skeleton';
import { finishedDetail } from '../../db/history';
import { db } from '../../db/schema';
import type { WorkoutSet } from '../../db/types';
import { LoadError } from '../../components/LoadError';
import { useLive } from '../../hooks/useLive';
import { formatSet } from '../../lib/setWords';
import { exerciseNamer, workoutTitle } from './historyWords';
import { detailMeta } from './detailMeta';
import { LiftLink } from './lift/LiftLink';
import styles from './History.module.css';

/** One finished workout: its sets per exercise, in the order they were logged. Plain rows for now. */
export function HistoryDetail() {
  const { sessionId = '' } = useParams();
  const detail = useLive(async () => {
    const d = await finishedDetail(sessionId);
    if (!d) return undefined;
    const gym = await db.gyms.get(d.session.gymId);
    return { ...d, unit: gym?.unit ?? d.sets.find((s) => s.load)?.load?.unit };
    // PLAN PERF1: kept for Back from one of its lifts.
  }, [sessionId], { key: `history.detail|${sessionId}` });
  if (detail.ready && !detail.error && !detail.data) return <Navigate to="/history" replace />;
  const value = detail.data;

  // Exercises in the order their first set was logged.
  const groups: Array<{ exerciseId: string; sets: WorkoutSet[] }> = [];
  for (const s of value?.sets ?? []) {
    const g = groups.find((x) => x.exerciseId === s.exerciseId);
    if (g) g.sets.push(s);
    else groups.push({ exerciseId: s.exerciseId, sets: [s] });
  }
  const nameOf = value ? exerciseNamer(value.session) : (id: string) => id;
  const meta = value ? detailMeta(value.session, value.sets, value.unit) : '';

  return (
    <>
      <TopBar title={value ? workoutTitle(value.session, value.logged) : 'Workout'} leading={<BackButton plain to="/history" label="Back to History" />}>
        {value && (
          <p className={`${styles.meta} num`} data-testid="history-meta">
            {meta}
          </p>
        )}
      </TopBar>
      {detail.error ? <LoadError text="Could not load this workout" onRetry={detail.retry} /> : null}
      {!value ? (
        !detail.error && <Skeleton height={180} />
      ) : (
        <>
          {groups.length === 0 ? (
            <p className={styles.meta}>No sets in this workout.</p>
          ) : (
            groups.map((g) => (
              <section key={g.exerciseId} className={styles.exercise} aria-label={nameOf(g.exerciseId)}>
                {/* The title already names a one exercise workout: no second time on the card. */}
                {!(groups.length === 1 && nameOf(g.exerciseId) === workoutTitle(value.session, value.logged)) ? (
                  <h2 className={styles.exerciseName}>
                    <LiftLink exerciseId={g.exerciseId} name={nameOf(g.exerciseId)} back={`/history/${sessionId}`} />
                  </h2>
                ) : (
                  // PLAN 7.1: the title names the one exercise, so its way to History and records is one quiet row.
                  <p className={styles.meta}>
                    <LiftLink exerciseId={g.exerciseId} name={nameOf(g.exerciseId)} back={`/history/${sessionId}`} label="History and records" />
                  </p>
                )}
                <ol className={styles.sets}>
                  {g.sets.map((s, i) => (
                    <li key={s.id} className={styles.set} data-testid="history-set">
                      <span className={styles.setIndex}>{i + 1}</span>
                      {s.kind === 'warmup' && <span className={styles.warm}>Warm up</span>}
                      {/* TF1-intake: an unsure warm up says so too (SPEC 0, 9.3). */}
                      {s.uncertain && <span className={styles.unsure} data-testid="history-set-unsure">Not sure</span>}
                      <span className="num">{formatSet(s)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          )}
        </>
      )}
    </>
  );
}
