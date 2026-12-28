import { LoadError } from '../../components/LoadError';
import { BackButton } from '../../ui/BackButton';
import { useNav } from '../../ui/nav';
import { ANSWERS_READ_FAILED } from './copy';
import styles from './Intake.module.css';

/** A redo whose saved answers, gym or kept draft could not be read: no questions (an empty set would write over the draft), only Try again or back to You. */
export function RedoReadError({ onRetry }: { onRetry: () => void }) {
  const go = useNav();
  return (
    <div className={styles.frame}>
      <div className={styles.screen}>
        <header className={styles.top}>
          <BackButton label="Back to You" onPress={() => go('/settings', { kind: 'pop', replace: true })} />
        </header>
        <main className={styles.body}>
          <LoadError text={ANSWERS_READ_FAILED} onRetry={onRetry} />
        </main>
      </div>
    </div>
  );
}
