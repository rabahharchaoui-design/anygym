import { QUICK_MINUTES, type QuickMinutes } from '../../lib/quick';
import styles from './Quick.module.css';

// "How long?" (SPEC 20.3): the four minute chips, shared by the choose screen and the swipe builder's
// first step (PLAN Q8). The picked one is pressed; the screen decides what a tap does.

export function MinuteChips({ chip, labelledBy, onPick }: { chip: QuickMinutes; labelledBy: string; onPick: (m: QuickMinutes) => void }) {
  return (
    <div className={styles.chips} role="group" aria-labelledby={labelledBy}>
      {QUICK_MINUTES.map((m) => (
        <button key={m} type="button" className={`${styles.chip} pressable num`} aria-pressed={chip === m} onClick={() => onPick(m)} data-testid={`min-${m}`}>
          {m} min
        </button>
      ))}
    </div>
  );
}
