// PLAN HT1 (Dec 15): the How to section at the end of the exercise view, below the sets, reached
// by scrolling past Log set. This part is in the main download and stays tiny: the section's body (the
// loop, the cues, the muscle line, More) is its own download.
// The logger stays exactly as it was: the section joins the page only once the person scrolls the
// page with a finger (or a wheel) or taps the "How to" chip. Until then nothing of it is in the page,
// so the first screen, its scroll and every tap on a set line are untouched. Once it has joined it sits
// right after the sets with the page's usual gap; the scroll area already ends at the pinned Log set's
// measured top (--dock-h and the rest bar's --dock-lift, ExerciseView), so the whole section scrolls
// clear of it. The view's own scroll (keepInView) still stops at the logger's end.
import { lazy, Suspense, useEffect, useId, useRef, useState, type ComponentType } from 'react';
import type { ExerciseInfo } from '../../lib/exerciseInfo';
import { prefersReducedMotion } from '../../ui/motion';
import styles from './HowTo.module.css';

type Props = { name: string; info: ExerciseInfo; exerciseId: string };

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

/** The chip's ask to the exercise view it sits in: show the section and scroll to it. */
const OPEN = 'howto:open';

/** The "How to" chip: the section joins the page (if it has not yet) and the view scrolls to it. */
export function scrollToHowTo(from: Element) {
  from.closest('main')?.dispatchEvent(new Event(OPEN));
}

/** Scrolls to the section, its title just under the pinned name (smooth, a jump with Reduce Motion). */
function scrollTo(section: HTMLElement) {
  const main = section.closest('main');
  if (!main) return;
  const pinned = main.querySelector<HTMLElement>('h2[data-pin]');
  const top = section.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - (pinned?.offsetHeight ?? 0);
  main.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function HowToSlot({ name, info, exerciseId }: Props) {
  const mark = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const [goTo, setGoTo] = useState(0);
  const titleId = useId();

  useEffect(() => {
    const main = mark.current?.closest('main');
    if (!main) return;
    const show = () => setShown(true);
    const open = () => {
      setShown(true);
      setGoTo((n) => n + 1);
    };
    const opts = { passive: true } as const;
    main.addEventListener('touchmove', show, opts);
    main.addEventListener('wheel', show, opts);
    main.addEventListener(OPEN, open);
    return () => {
      main.removeEventListener('touchmove', show);
      main.removeEventListener('wheel', show);
      main.removeEventListener(OPEN, open);
    };
  }, []);

  useEffect(() => {
    if (goTo > 0 && ref.current) scrollTo(ref.current);
  }, [goTo]);

  // An empty mark keeps the listeners' place in the page; it takes no room (display: contents).
  if (!shown) return <span ref={mark} className={styles.mark} aria-hidden="true" />;
  return (
    <>
      <span ref={mark} className={styles.mark} aria-hidden="true" />
      <div className={styles.anchor} data-howto-anchor="">
        <section ref={ref} className={styles.section} aria-labelledby={titleId} data-testid="howto">
          <h3 id={titleId} className={styles.title}>
            How to
          </h3>
          <Suspense fallback={<div className={styles.placeholder} aria-hidden="true" />}>
            <Body name={name} info={info} exerciseId={exerciseId} />
          </Suspense>
        </section>
      </div>
    </>
  );
}
