import { useLayoutEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Session } from '../db/types';
import { useNow } from '../hooks/useNow';
import { formatElapsed } from '../lib/timer';
import { FADE, FADE_OUT, SHEET_SPRING } from './motion';
import { observeSizeNextFrame } from './observeSize';
import { useNav } from './nav';
import styles from './ResumeBar.module.css';
import { useReducedMotionLive } from './useReducedMotionLive';

type Props = { session: Session | null; /** "Day 1" or "Workout" (screens/history/historyWords workoutShortTitle, PLAN M19a2). */ label?: string; hidden?: boolean; /** PLAN 4.3: a run is going on (shown when no workout is): one tap back to the Run tab. */ run?: boolean };

/**
 * "Day 1 · 12:34 · Resume" (or "Workout · …" for a quick one) floating just above the tab bar while a workout is active (ux-critic,
 * like a music mini player): the workout keeps going on any tab, one tap goes back to its list.
 */
export function ResumeBar({ session, label = 'Workout', hidden = false, run = false }: Props) {
  const reduce = useReducedMotionLive();
  const go = useNav();
  const show = (!!session || run) && !hidden;
  const now = useNow(1000, show && !!session);
  // Weekly minors 1: the shell keeps space for the bar by its real height (AppShell.module.css
  // --resume-space), so at a large text size a two line bar never covers a message above it.
  const barRef = useRef<HTMLButtonElement>(null);
  const kind = show ? (session ? 'workout' : 'run') : null;
  useLayoutEffect(() => {
    const bar = barRef.current;
    const shell = bar?.closest<HTMLElement>('[data-shell]');
    if (!bar || !shell) return;
    const write = () => shell.style.setProperty('--resume-bar-h', `${bar.offsetHeight}px`);
    write();
    const stop = observeSizeNextFrame(bar, write);
    return () => {
      stop();
      shell.style.removeProperty('--resume-bar-h');
    };
  }, [kind]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="resume"
          className={styles.wrap}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, transition: FADE_OUT }}
          transition={reduce ? FADE : SHEET_SPRING}
        >
          {session ? (
            <button ref={barRef} type="button" className={`${styles.bar} pressable`} data-testid="resume-bar" onClick={() => go(`/workout/${session.id}`, { kind: 'push' })}>
              <span className={styles.dot} data-round="ok" aria-hidden="true" />
              <span className={styles.text}>
                {label} · <span className="num">{formatElapsed(Math.max(0, now - session.startedAt) / 1000)}</span>
              </span>
              <span className={styles.resume}>Resume</span>
            </button>
          ) : (
            <button ref={barRef} type="button" className={`${styles.bar} pressable`} data-testid="run-bar" onClick={() => go('/run')}>
              <span className={styles.dot} data-round="ok" aria-hidden="true" />
              <span className={styles.text}>Run in progress</span>
              <span className={styles.resume}>Open</span>
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

