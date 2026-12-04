import { BackButton } from '../../../ui/BackButton';
import type { QuickMinutes } from '../../../lib/quick';
import { MinuteChips } from '../MinuteChips';
import quick from '../Quick.module.css';
import styles from './Builder.module.css';

// PLAN Q8, step one of the swipe builder (SPEC 20.3 addendum): the minutes first, with the same chips
// as the choose screen, the usual one picked. A tap on a chip opens the deck at those minutes.

export function DurationStep({ chip, onPick, onBack }: { chip: QuickMinutes; onPick: (m: QuickMinutes) => void; onBack: () => void }) {
  return (
    <div className={`${quick.screen} ${styles.duration}`} data-stage="builder-time" data-testid="builder-time">
      <header className={quick.deckHead}>
        <BackButton label="Back to the workouts" onPress={onBack} />
        <h1 className={quick.deckTitle}>Build your own</h1>
      </header>
      <h2 id="builder-long" className={styles.giant}>
        How long?
      </h2>
      <MinuteChips chip={chip} labelledBy="builder-long" onPick={onPick} />
      <p className={styles.lead}>Then swipe: right adds a move, left skips it.</p>
    </div>
  );
}
