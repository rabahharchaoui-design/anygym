import { Button } from '../../ui/Button';
import type { GpsStatus, GpsWords } from '../../lib/run';
import styles from './LocationCard.module.css';

type Props = {
  status: GpsStatus;
  words: GpsWords;
  /** Opens the GPS sheet: why we ask, then the phone asks (or, when turned off, how to turn it on). */
  onTurnOn: () => void;
};

/**
 * PLAN M19d: with location off the Run tab shows this small card instead of a map of the whole
 * world (there is nothing to centre it on): what is true in one line, then one real button. A run
 * can still start without it.
 */
export function LocationCard({ status, words, onTurnOn }: Props) {
  const action = status === 'ask' || status === 'denied' ? { label: 'Turn on GPS', run: onTurnOn } : null;
  // Refused (not just not asked yet): what the run will be is said before it starts, whatever goal is picked.
  const line = status === 'none' ? words.lines[0] : status === 'denied' ? 'Location is off. Only your time will be kept.' : 'No location, so no map. You can still start.';
  return (
    <section className={styles.card} aria-label={words.title} data-testid="run-location-off">
      <p className={styles.line}>{line}</p>
      {action && (
        <Button variant="primary" size="md" block={false} onClick={action.run} data-testid="run-location-on">
          {action.label}
        </Button>
      )}
    </section>
  );
}
