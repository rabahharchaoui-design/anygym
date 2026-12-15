// PLAN HT1 (Rabah, Dec 15): the How to section at the end of the exercise view, below the sets, reached
// by scrolling past Log set. This part is in the main download and stays tiny: the section's body (the
// loop, the cues, the muscle line, More) is its own download, fetched only when the section nears view,
// so the logger's first paint and the main bundle do not change. A flexible gap in front of it keeps it
// out of the first screen even when the sets are short, so Log set and the sets never move.
import { lazy, Suspense, useId, useRef, useState, type ComponentType } from 'react';
import type { ExerciseInfo } from '../../lib/exerciseInfo';
import { useInView } from '../../hooks/useInView';
import { prefersReducedMotion } from '../../ui/motion';
import styles from './HowTo.module.css';

type Props = { name: string; info: ExerciseInfo };

/** The body's download; a failed fetch (offline before the app was kept) shows the honest line, never a crash. */
const Body = lazy(
  (): Promise<{ default: ComponentType<Props> }> => import('./HowTo').catch(() => ({ default: Unavailable })),
);

function Unavailable() {
  return (
    <p className={styles.honest} data-testid="howto-empty">
      How to shows when you are back online.
    </p>
  );
}

const scroller = (el: Element) => el.closest('main');

/**
 * The "How to" chip: scrolls the exercise view to the section, its title just under the pinned name
 * (smooth, but a jump with Reduce Motion).
 */
export function scrollToHowTo(from: Element) {
  const main = from.closest('main');
  const section = main?.querySelector<HTMLElement>('[data-testid="howto"]');
  if (!main || !section) return;
  const pinned = main.querySelector<HTMLElement>('h2[data-pin]');
  const top = section.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - (pinned?.offsetHeight ?? 0);
  main.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function HowToSlot({ name, info }: Props) {
  const ref = useRef<HTMLElement>(null);
  // Fetched about a screen before it shows, and kept once fetched.
  const near = useInView(ref, true, '0px 0px 600px 0px', scroller);
  const [wanted, setWanted] = useState(false);
  const titleId = useId();
  if (near && !wanted) setWanted(true);
  return (
    <>
      <div className={styles.gap} aria-hidden="true" />
      <div className={styles.anchor}>
        <section ref={ref} className={styles.section} aria-labelledby={titleId} data-testid="howto">
          <h3 id={titleId} className={styles.title}>
            How to
          </h3>
          {wanted ? (
            <Suspense fallback={<div className={styles.placeholder} aria-hidden="true" />}>
              <Body name={name} info={info} />
            </Suspense>
          ) : (
            <div className={styles.placeholder} aria-hidden="true" />
          )}
        </section>
      </div>
    </>
  );
}
