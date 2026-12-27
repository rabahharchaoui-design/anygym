import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { FADE, FADE_OUT, PUSH } from '../../ui/motion';
import { useNow } from '../../hooks/useNow';
import { REST_STEP_SEC, isRestDone, remainingSec, restFraction, type Rest } from '../../lib/rest';
import { formatElapsed } from '../../lib/timer';
import { playTone } from '../../lib/tone';
import { buzz } from '../../ui/haptics';
import styles from './RestDock.module.css';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';

type Props = {
  rest: Rest;
  onExtend: () => void;
  onShorten: () => void;
  onSkip: () => void;
  onDone: () => void;
  /** Only a picture of it under an edge swipe (WorkoutUnder): no tone, no vibration, and it never closes itself. */
  still?: boolean;
};

/** How long "Rest over" stays before the bar goes away. */
const DONE_LINGER_MS = 2500;

/** Rest timer (SPEC 5.1, 21.1; Monolith PLAN M17): a flat row at the bottom, a hairline on top, "Rest" small, the clock large, −15, +15 and Skip as words, the countdown a thin ice blue line that shortens; a soft tone at 0. */
export function RestDock({ rest, onExtend, onShorten, onSkip, onDone, still = false }: Props) {
  const reduce = useReducedMotionLive();
  const now = useNow(250);
  const done = isRestDone(rest, now);
  // Tone only when we watched it reach 0, not when reopening the app long after.
  const sawRunning = useRef(!isRestDone(rest, Date.now()));
  // The latest onDone, read when the linger ends: the screen passes a new callback on every render
  // (its clock ticks each second), which must not restart the 2.5 s wait (PLAN 1.7h).
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (still) return;
    if (!done) {
      sawRunning.current = true;
      return;
    }
    if (sawRunning.current) {
      sawRunning.current = false;
      playTone();
      buzz([120, 80, 120]);
    }
    const t = window.setTimeout(() => onDoneRef.current(), DONE_LINGER_MS);
    return () => window.clearTimeout(t);
  }, [done, still]);

  const left = remainingSec(rest, now);
  const fraction = restFraction(rest, now);

  return (
    <motion.div
      className={styles.rest}
      data-done={done}
      data-testid="rest-timer"
      role="timer"
      aria-label={done ? 'Rest over' : `Rest, ${left} seconds left`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, transition: FADE_OUT }}
      transition={reduce ? FADE : PUSH}
    >
      {/* Monolith (PLAN M17): the countdown is a thin ice blue line along the top that shortens. */}
      <span className={styles.restLine} aria-hidden="true" style={{ transform: `scaleX(${done ? 0 : fraction})` }} />
      <div className={styles.restText}>
        <span className={styles.restLabel}>{done ? 'Rest over' : 'Rest'}</span>
        <span className={`${styles.restClock} num`} data-testid="rest-clock">
          {/* Plain tabular numerals (PLAN M17): the rolling digits showed a sliver of the next digit by the label. */}
          {done ? 'Go' : formatElapsed(left)}
        </span>
      </div>
      <button type="button" className={`${styles.restButton} pressable`} onClick={onShorten} disabled={done} aria-label={`Take off ${REST_STEP_SEC} seconds`}>
        −{REST_STEP_SEC}
      </button>
      <button type="button" className={`${styles.restButton} pressable`} onClick={onExtend} aria-label={`Add ${REST_STEP_SEC} seconds`}>
        +{REST_STEP_SEC}
      </button>
      <button type="button" className={`${styles.restButton} pressable`} onClick={onSkip}>
        {done ? 'Close' : 'Skip'}
      </button>
    </motion.div>
  );
}
