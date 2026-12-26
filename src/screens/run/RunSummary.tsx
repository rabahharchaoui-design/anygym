import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { FinishedRun } from '../../hooks/runEngine';
import { RUN_TYPES, VERDICT_WORDS, drawRunRoute, runNote, runVerdict, summaryOf, type RunVerdict } from '../../lib/run';
import { Button } from '../../ui/Button';
import { DrawnCheck } from '../../ui/celebrate';
import { RouteMap } from './RouteMap';
import { RunSplits } from './RunSplits';
import { RunFacts } from './RunFacts';
import { TimeOnly } from './TimeOnly';
import { useRunShare } from './RunShare';
import { RunStats } from './RunStats';
import { workoutDate } from '../history/historyWords';
import styles from './Summary.module.css';

type Props = {
  finished: FinishedRun;
  reduceMotion: boolean;
  onDone: () => void;
  onDiscard: () => void;
  /** TF1-run: the last Discard could not delete the run; it is still saved and Discard tries again. */
  discardFailed?: boolean;
};
// The entrance is plain CSS (Summary.module.css): the page fades in and its content rises from the
// bottom, where End was held.

/**
 * What a run comes to, plainly (PLAN 4.3): distance, moving time, average pace, the splits and the
 * route with its dashed gaps, all read from the stored run. A run with no GPS or next to no
 * distance shows no numbers: it says so and offers Discard or Keep. PLAN 4.6 adds the saved check,
 * the best split, new records, the ghost result, the share card and the GPX export.
 */
export function RunSummary({ finished, reduceMotion, onDone, onDiscard, discardFailed = false }: Props) {
  const verdict = runVerdict(finished.run);

  return createPortal(
    <section className={styles.summary} data-testid="run-summary" data-verdict={verdict} role="dialog" aria-modal="true" aria-label="Run summary">
      {verdict === 'ok' ? <Saved finished={finished} reduceMotion={reduceMotion} onDone={onDone} /> : <Plain run={finished.run} verdict={verdict} onDone={onDone} onDiscard={onDiscard} discardFailed={discardFailed} />}
    </section>,
    document.body,
  );
}

/**
 * A run with numbers (PLAN M3), in the order of a good run summary: the saved check and the day,
 * the route as the hero across the top half, the stat row, what it earned, the splits with the best
 * one marked, Export GPX; Share card and Done stay docked at the foot, so Done is always in reach.
 */
function Saved({ finished, reduceMotion, onDone }: Omit<Props, 'onDiscard' | 'discardFailed'>) {
  const { run, unit } = finished;
  const summary = useMemo(() => summaryOf(run, unit), [run, unit]);
  const route = useMemo(() => drawRunRoute(run), [run]);
  // Time, distance and pace never disagree without a word (lib/run/runNote.ts).
  const note = runNote(run, route.dashed.length > 0);
  const type = RUN_TYPES.find((t) => t.value === run.type)?.label ?? 'Run';
  const share = useRunShare({ run, unit });
  return (
    <>
      <div className={styles.scroll}>
        <header className={styles.head}>
          <h2 className={styles.saved} data-testid="summary-saved">
            <DrawnCheck draw={!reduceMotion} className={styles.savedCheck} />
            Run saved
          </h2>
          <p className={`${styles.kind} num`}>
            {workoutDate(run.startedAt)} · {type}
            {run.goal ? ` · ${run.goal}` : ''}
          </p>
        </header>
        <RouteMap route={route} reduceMotion={reduceMotion} resize="ok" hero />
        <RunStats summary={summary} unit={unit} ids="summary" />
        {note.line && (
          <p className={styles.quiet} data-testid="run-note">
            {note.line}
          </p>
        )}
        <RunFacts run={run} unit={unit} reduce={reduceMotion} />
        <RunSplits run={run} unit={unit} />
        <div className={styles.more}>{share.gpxButton}</div>
        {share.note}
      </div>
      <div className={styles.actions} data-pair>
        {share.shareButton}
        <Button size="md" onClick={onDone} data-testid="summary-done">
          Done
        </Button>
      </div>
      {share.sheet}
    </>
  );
}

/** No GPS, or next to no distance: no numbers, said plainly, with Discard or Keep. Location off: its time, and how to turn it on. */
function Plain({ run, verdict, onDone, onDiscard, discardFailed }: { run: FinishedRun['run']; verdict: Exclude<RunVerdict, 'ok'>; onDone: () => void; onDiscard: () => void; discardFailed: boolean }) {
  const keep = (
    <Button variant={verdict === 'time-only' ? 'primary' : 'secondary'} size="lg" onClick={onDone} data-testid="summary-keep">
      {verdict === 'time-only' ? 'Done' : 'Keep it anyway'}
    </Button>
  );
  return (
    <>
      <div className={styles.plain}>
        <h2 className={styles.plainTitle} data-testid="summary-plain">
          {VERDICT_WORDS[verdict].title}
        </h2>
        {verdict === 'time-only' ? <TimeOnly run={run} /> : <p className={styles.plainLine}>{VERDICT_WORDS[verdict].line}</p>}
        {discardFailed && (
          <p className={styles.plainLine} role="alert" data-testid="summary-discard-failed">
            Could not discard this run. Try again.
          </p>
        )}
      </div>
      <div className={styles.actions}>
        {/* A timed run is worth keeping: Done leads. With nothing measured, Discard does. */}
        {verdict === 'time-only' && keep}
        <Button variant={verdict === 'time-only' ? 'secondary' : 'primary'} size="lg" onClick={onDiscard} data-testid="summary-discard">
          Discard
        </Button>
        {verdict !== 'time-only' && keep}
      </div>
    </>
  );
}
