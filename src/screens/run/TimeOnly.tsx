import type { Run } from '../../db/types';
import { VERDICT_WORDS, locationSteps, platformOf } from '../../lib/run';
import { timedGoal } from '../../lib/run/runTypes';
import { formatElapsed } from '../../lib/timer';
import { DataField } from '../../ui/DataField';
import styles from './Summary.module.css';
import sheet from './Run.module.css';

/**
 * A run with location off (first-time user review, Dec 26): its time, the goal it was started with, why there is nothing else,
 * and how to turn location on for the next one. Used by the finish screen and the run's detail.
 */
export function TimeOnly({ run }: { run: Run }) {
  const goal = timedGoal(run);
  return (
    <div className={styles.timeOnly}>
      <DataField label="Time" value={formatElapsed(run.movingSec)} size="large" testId="run-time-only" />
      {goal && <p className={styles.plainLine} data-testid="timed-goal">{goal}</p>}
      <p className={styles.plainLine}>{VERDICT_WORDS['time-only'].line}</p>
      <p className={styles.plainLine}>To measure your next run:</p>
      <ol className={sheet.steps}>
        {locationSteps(platformOf(navigator.userAgent)).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ol>
    </div>
  );
}
