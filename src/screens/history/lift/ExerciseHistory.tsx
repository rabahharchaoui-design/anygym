// One exercise's History, Charts and Records (PLAN 7.1, SPEC 21.1, 8.5), reached from its exercise
// info page ("History and records") and from a History workout's exercise name. Its own download.
// Records, then charts, then every workout with it; nothing logged is one honest empty state.
import { useLocation, useParams } from 'react-router-dom';
import { TopBar } from '../../../ui/TopBar';
import { BackButton } from '../../../ui/BackButton';
import { Skeleton } from '../../../ui/Skeleton';
import { Reveal } from '../../../ui/Reveal';
import { EmptyState } from '../../../ui/EmptyState';
import { LoadError } from '../../../components/LoadError';
import { exerciseNameOf } from '../../../data/importMatch';
import { useExerciseLog } from '../../../hooks/useExerciseLog';
import { liftHistory } from '../../../lib/liftHistory';
import { exerciseNamer } from '../historyWords';
import { isAssisted } from './liftWords';
import { LiftRecords } from './LiftRecords';
import { LiftCharts } from './LiftCharts';
import { LiftSessions } from './LiftSessions';
import styles from '../History.module.css';

/** Where Back goes and the name to show, handed over by the screen that opened this one. */
export type LiftLinkState = { back?: string; backLabel?: string; name?: string };

export function ExerciseHistory() {
  const { exerciseId = '' } = useParams();
  const state = (useLocation().state ?? {}) as LiftLinkState;
  const log = useExerciseLog(exerciseId, exerciseNamer);
  const name = state.name ?? exerciseNameOf(exerciseId) ?? exerciseId;
  const back = state.back ?? '/history';
  const h = log.data ? liftHistory(log.data.sessions, log.data.unit, isAssisted(name)) : null;
  const empty = h && h.dated.length === 0 && h.imported.length === 0;
  return (
    <>
      <TopBar title={name} leading={<BackButton plain to={back} label={state.backLabel ?? 'Back to History'} />}>
        <p className={styles.meta}>History and records</p>
      </TopBar>
      {log.error ? <LoadError text="Could not load this lift's history" onRetry={log.retry} /> : null}
      {/* PLAN POL1: on a first open the records fade in over their skeleton (ui/Reveal). */}
      <Reveal waiting={!h && !log.error} skeleton={<Skeleton height={180} className={styles.groupSkeleton} />}>
      {!h ? null : empty ? (
        <EmptyState title="Nothing logged yet" next="Finish a workout with this lift and its history, charts and records show here." />
      ) : (
        <div data-testid="lift-history">
          <LiftRecords h={h} />
          <LiftCharts h={h} />
          <LiftSessions dated={h.dated} imported={h.imported} />
        </div>
      )}
      </Reveal>
    </>
  );
}
