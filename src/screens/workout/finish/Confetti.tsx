import { useLayoutEffect, useMemo, useRef } from 'react';
import { confettiPieces } from '../../../ui/celebrate/confetti';
import { FINISH } from '../../../ui/motion';
import styles from './Confetti.module.css';

/**
 * The flat confetti burst (docs/finish-celebration.md Sequence 1): about 40 rectangles and squares in
 * white, titanium and ice blue from the headline, once, settling off screen in 1.2 s. Each piece
 * runs its seeded transform and opacity keyframes on the compositor (WAAPI); a piece at rest is
 * invisible, so a skip (every animation finished) leaves nothing on screen. Mounted only while the
 * sequence plays (never with reduced motion).
 */
/** The pieces leave in eight groups, FINISH.confettiStagger ms apart. */
const GROUPS = 8;
const groupDelay = (i: number): number => (i % GROUPS) * FINISH.confettiStagger;

export function Confetti({ width, height }: { width: number; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  const pieces = useMemo(() => confettiPieces(FINISH.confettiCount, width, height), [width, height]);
  useLayoutEffect(() => {
    const els = box.current ? Array.from(box.current.children) : [];
    const runs = els.map((el, i) => el.animate(pieces[i]!.frames, { duration: FINISH.confettiMs, easing: 'linear', delay: groupDelay(i) }));
    return () => runs.forEach((a) => a.cancel());
  }, [pieces]);
  return (
    <div ref={box} className={styles.burst} aria-hidden="true" data-testid="finish-confetti">
      {pieces.map((p, i) => (
        <i key={i} className={styles.piece} data-color={p.color} style={{ width: p.w, height: p.h }} />
      ))}
    </div>
  );
}
