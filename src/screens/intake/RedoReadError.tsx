import { useEffect, useRef } from 'react';
import { LoadError } from '../../components/LoadError';
import { BackButton } from '../../ui/BackButton';
import { useNav } from '../../ui/nav';
import { ANSWERS_READ_FAILED } from './copy';
import focusStyles from './Focus.module.css';
import styles from './Intake.module.css';

/**
 * A redo whose saved answers, gym or kept draft could not be read: no questions (an empty set would write over the draft), only Try again or back to You.
 * It opens with the focus on its heading. `failures` counts the reads that failed: the focus stays on Try again, and each one after the first is said again.
 */
export function RedoReadError({ failures, onRetry }: { failures: number; onRetry: () => void }) {
  const go = useNav();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div className={styles.frame}>
      <div className={styles.screen}>
        <header className={styles.top}>
          <BackButton label="Back to You" onPress={() => go('/settings', { kind: 'pop', replace: true })} />
        </header>
        <main className={styles.body}>
          <LoadError text={ANSWERS_READ_FAILED} onRetry={onRetry} headingRef={heading} />
          {/* A new node each time, so the same words are news to a screen reader. */}
          <p className={focusStyles.srOnly} role="status">
            {failures > 1 && <span key={failures}>{ANSWERS_READ_FAILED}</span>}
          </p>
        </main>
      </div>
    </div>
  );
}
