import { Link } from 'react-router-dom';
import { TopBar } from '../ui/TopBar';
import { Skeleton } from '../ui/Skeleton';
import { afterLanding, useNav } from '../ui/nav';
import { LoadError } from '../components/LoadError';
import { lazyPart } from '../components/LazyScreen';
import { useArrivalSpot } from '../ui/ScrollSpot';
import { Reveal } from '../ui/Reveal';
import { listFinished } from '../db/history';
import { useEffect, useState } from 'react';
import { afterPaint } from '../ui/afterPaint';
import { useLive } from '../hooks/useLive';
import { preloadDetails } from './lazyScreens';
import { useFinishedRuns } from '../hooks/useRuns';
import { historyFeed, thisWeekLine } from './history/historyFeed';
import { HistoryRow } from './history/HistoryRow';
import { EmptyState } from '../ui/EmptyState';
import { RunRow } from './history/RunRow';
import { importNumbers, workoutDate, workoutFacts, workoutTitle } from './history/historyWords';
import { dayKey } from '../lib/dayKey';
import styles from './history/History.module.css';

/**
 * History (minimal honest version, PLAN 1.10c): every finished workout with its date, name and set
 * count; tap one to see its sets. The empty state shows only when there truly are none: a failed
 * read (workouts or runs) says so with Try again and keeps the last list it had (PLAN 1.7f, 4.6a).
 */
// PLAN 7.1: the calendar is its own download (it brings the run rules); its slot keeps its height while
// it loads. Dec 18: a calendar file that cannot load leaves the calendar out; the list works fully.
const HistoryCalendar = lazyPart(
  () => import('./history/HistoryCalendar').then((m) => m.HistoryCalendar),
  <div className={styles.calendarSlot} aria-hidden="true" />,
);

/** More rows than a tall phone shows under the calendar. */
const FIRST_ROWS = 14;

export function HistoryScreen() {
  // PLAN PERF1: kept for History drawn again (a tab tapped again, Back from a workout).
  const list = useLive(() => listFinished(), [], { key: 'history.list' });
  const go = useNav();
  const runsRead = useFinishedRuns();
  // PLAN PERF1 (D): a workout, a lift and a run of this list open without waiting for their files.
  useEffect(() => preloadDetails('history'), []);
  // PLAN PERF1: the first screenful of rows is drawn with the tap; the rest (below the fold) once the
  // screen has landed and painted, so a long History never holds the switch's first frame.
  // PLAN POL1: coming back to a scrolled place draws every row at once, so it shows there in the first frame.
  const arrival = useArrivalSpot();
  const [whole, setWhole] = useState(() => !!arrival && arrival.top > 0);
  useEffect(() => {
    let painted = () => {};
    const landed = afterLanding(() => (painted = afterPaint(() => setWhole(true))));
    return () => {
      landed();
      painted();
    };
  }, []);
  const waiting = !list.ready || !runsRead.ready;
  const items = list.data ?? [];
  const runs = runsRead.data?.runs ?? [];
  const unit = runsRead.data?.unit ?? 'km';
  const retryReads = () => {
    if (list.error) list.retry();
    if (runsRead.error) runsRead.retry();
  };
  const numbers = importNumbers(items.map((x) => x.session));
  const feed = historyFeed(items, runs);
  const imported = feed.imported;
  const row = ({ session, sets, logged }: (typeof items)[number]) => {
    const no = numbers.get(session.id);
    const sub = session.imported ? (no ? `Workout ${no.n} of ${no.of}` : '') : workoutDate(session.startedAt);
    const note =
      session.imported && session.note ? (
        <span className={styles.rowNote} data-testid="history-note">
          {session.note}
        </span>
      ) : null;
    return <HistoryRow key={session.id} to={`/history/${session.id}`} testId="history-row" title={workoutTitle(session, logged)} sub={sub} note={note} facts={workoutFacts(session, sets)} {...(session.imported ? {} : { day: dayKey(new Date(session.startedAt)) })} />;
  };
  const hasRows = feed.dated.length > 0 || imported.length > 0;
  return (
    <>
      <TopBar
        title="History"
        giant
        trailing={
          runs.length > 0 && hasRows ? (
            <Link
              to="/history/runs"
              className={`${styles.runsLink} pressable`}
              data-testid="history-runs-link"
              onClick={(e) => {
                e.preventDefault();
                go('/history/runs');
              }}
            >
              Run records and heatmap
            </Link>
          ) : undefined
        }
      >
        {/* PLAN POL1: its line is kept while the list loads (blank), so the list below never moves when it lands. */}
        {waiting ? (
          <p className={`${styles.week} num`} aria-hidden="true">
            {'\u00a0'}
          </p>
        ) : feed.dated.length > 0 && (
          <p className={`${styles.week} num`} data-testid="history-week">
            {thisWeekLine(feed.dated, Date.now())}
          </p>
        )}
      </TopBar>
      {/* PLAN 4.6a: a failed runs read is said too, never shown as "no runs". One line, one Try again for both reads. */}
      {list.error || runsRead.error ? <LoadError text={list.error ? 'Could not load workouts' : 'Could not load runs'} onRetry={retryReads} /> : null}
      {/* PLAN POL1: on a first open the list fades in over its skeleton (ui/Reveal). */}
      <Reveal waiting={waiting} skeleton={<Skeleton height={76} />}>
      {(list.error || runsRead.error) && items.length === 0 && runs.length === 0 ? null : feed.dated.length === 0 && imported.length === 0 ? (
        // Board 12, the shared empty state (M15): no picture, the one next step over the ice blue line.
        <EmptyState title="No workouts yet" next="Your first one shows up here." action={{ label: 'Start workout', onPress: () => go('/', { kind: 'tab' }) }} />
      ) : (
        <>
          {feed.dated.length > 0 && (
            <HistoryCalendar workouts={items} runs={runs} now={Date.now()} />
          )}
          {feed.dated.length > 0 && (
            <ul className={styles.list} aria-label="Finished workouts and runs">
              {(whole ? feed.dated : feed.dated.slice(0, FIRST_ROWS)).map((d) => (d.kind === 'run' ? <RunRow key={d.run.id} run={d.run} unit={unit} /> : row(d.workout)))}
            </ul>
          )}
          {imported.length > 0 && (whole || feed.dated.length < FIRST_ROWS) && (
            <section className={styles.group} aria-label="Imported workouts">
              {/* Imported workouts have no dates (SPEC 9.3): one heading says so, once. */}
              <h2 className={styles.groupTitle}>Imported · no dates</h2>
              <ul className={styles.list}>{imported.map(row)}</ul>
            </section>
          )}
        </>
      )}
      </Reveal>
    </>
  );
}
