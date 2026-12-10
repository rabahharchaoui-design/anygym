import { Button } from '../../ui/Button';
import type { GpsStatus, GpsWords } from '../../lib/run';
import styles from './LocationCard.module.css';

type Props = {
  status: GpsStatus;
  words: GpsWords;
  /** Location not asked yet: the phone asks now. */
  onAsk: () => void;
  /** Location turned off for AnyGym: the steps to turn it back on (the GPS sheet). */
  onHelp: () => void;
};

/**
 * PLAN M19d: with location off the Run tab shows this small card instead of a map of the whole
 * world (there is nothing to centre it on): what is true in one line, then one real button. A run
 * can still start without it.
 */
export function LocationCard({ status, words, onAsk, onHelp }: Props) {
  const action = status === 'ask' ? { label: 'Turn on GPS', run: onAsk } : status === 'denied' ? { label: 'Turn on GPS', run: onHelp } : null;
  return (
    <section className={styles.card} aria-labelledby="run-location-title" data-testid="run-location-off">
      <h2 id="run-location-title" className={styles.title}>
        {words.title}
      </h2>
      <p className={styles.line}>{status === 'none' ? words.lines[0] : 'Turn it on to see where you are and map your run. You can still start without it.'}</p>
      {action && (
        <Button variant="primary" size="md" block={false} onClick={action.run} data-testid="run-location-on">
          {action.label}
        </Button>
      )}
    </section>
  );
}
