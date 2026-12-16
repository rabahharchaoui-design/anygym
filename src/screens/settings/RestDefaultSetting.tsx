// You → Rest timer (PLAN 7.2, SPEC 8.7 "rest timer defaults"): the rest after a set when the plan, the
// coach and the exercise's own rest give none. 30 s to 5 min in 30 s steps, 90 s until changed. Every
// step saves.
import { useEffect, useState } from 'react';
import { useLive } from '../../hooks/useLive';
import { getProfile } from '../../db/intake';
import { setRestDefault } from '../../db/restDefault';
import { REST_DEFAULT_MAX, REST_DEFAULT_MIN, REST_DEFAULT_STEP, restDefaultOf } from '../../lib/restDefault';
import { RepsStepper } from '../workout/RepsStepper';
import styles from '../Settings.module.css';

export function RestDefaultSetting() {
  const profile = useLive(() => getProfile(), []);
  const saved = restDefaultOf(profile.data?.restDefaultSec);
  const [value, setValue] = useState(saved);
  const [error, setError] = useState(false);
  // The saved value wins once read (and after a change in another tab).
  useEffect(() => setValue(saved), [saved]);

  const change = (seconds: number) => {
    setValue(seconds);
    setError(false);
    setRestDefault(seconds).catch(() => setError(true));
  };

  return (
    <section className={styles.group} aria-labelledby="set-rest">
      <h2 id="set-rest" className={styles.groupTitle}>
        Rest timer
      </h2>
      <div className={styles.card} data-testid="settings-rest">
        <div className={styles.restRow}>
          <span className={styles.unitText}>
            <span className={styles.unitLabel}>Default rest</span>
            <span className={styles.unitHint}>After each set, when your plan, the coach or the exercise does not set one.</span>
          </span>
          <RepsStepper label="Rest" unit="seconds" value={value} onChange={change} min={REST_DEFAULT_MIN} max={REST_DEFAULT_MAX} step={REST_DEFAULT_STEP} compact />
        </div>
      </div>
      <p className={styles.error} role="status">
        {error ? 'Could not save that. Try again.' : ''}
      </p>
    </section>
  );
}
