import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { FINISH } from './motion';
import { ringHalves, sweepFrames } from './ringSweep';
import styles from './WeekDial.module.css';

type Props = {
  /** 0 to 1, how full the ring is (lib/streak weekFraction). */
  fraction: number;
  /** The finish sequence animates the arcs itself (screens/workout/finish/playSequence): mark them. */
  seq?: boolean;
  /**
   * PLAN 5.1: fill on once from this value to `fraction` (FINISH.ringMs, transforms only). Undefined,
   * equal to `fraction` or with reduced motion: the end state at once.
   */
  from?: number;
  reduced?: boolean;
};

/**
 * The weekly ring's dial (PLAN M18b; the one ring for the week, shared by the finish screen and
 * Today in PLAN 5.1): a titanium track and an ice arc drawn by two clipped half rings turned by
 * transforms (ui/ringSweep), so a fill runs on the compositor; at rest each half holds its angle.
 * The parent sets its size (--ring, --stroke), is position: relative and carries the words.
 */
export function WeekDial({ fraction, seq, from, reduced }: Props) {
  const end = ringHalves(fraction);
  const right = useRef<HTMLSpanElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const turn = (deg: number) => ({ transform: `rotate(${deg}deg)` }) as CSSProperties;
  // Each fill is handled once: played, or skipped for reduced motion (turning it off later never replays it).
  const handled = useRef('');
  const reducedNow = useRef(reduced);
  reducedNow.current = reduced;
  useLayoutEffect(() => {
    const key = `${from}>${fraction}`;
    if (from === undefined || from === fraction || handled.current === key) return;
    handled.current = key;
    if (reduced) return;
    const frames = sweepFrames(fraction, 13, from);
    const runs = (
      [
        [right.current, 'right'],
        [left.current, 'left'],
      ] as const
    ).map(([el, side]) => el?.animate?.(frames.map((f) => ({ offset: f.offset, transform: `rotate(${f[side]}deg)` })), { duration: FINISH.ringMs, easing: 'linear' }));
    return () => {
      runs.forEach((a) => a?.cancel());
      // Stopped for any reason but reduced motion (a remount): it may play again.
      if (!reducedNow.current) handled.current = '';
    };
  }, [fraction, from, reduced]);
  return (
    <span className={styles.dial} aria-hidden="true">
      <span className={styles.track} data-round="ok" />
      <span className={styles.half} data-side="right">
        <span ref={right} className={styles.arc} data-side="right" data-round="ok" data-seq={seq ? 'ring-right' : undefined} data-fraction={fraction} style={turn(end.right)} />
      </span>
      <span className={styles.half} data-side="left">
        <span ref={left} className={styles.arc} data-side="left" data-round="ok" data-seq={seq ? 'ring-left' : undefined} data-fraction={fraction} style={turn(end.left)} />
      </span>
    </span>
  );
}
