import { useRef } from 'react';
import { useRunBadges } from '../../hooks/useRunBadges';
import { FINISH } from '../../ui/motion';
import { FinishBadges } from '../workout/finish/FinishBadges';
import { useSequence } from '../workout/finish/useSequence';
import styles from './Summary.module.css';

/** The run's own once ever claim (db/celebrations.ts claimBig is one per id; the run's records use the run id). */
export const RUN_BADGES_CLAIM = 'run-badges:';

type Props = { runId: string; reduce: boolean; hold: boolean };

/**
 * PLAN 5.3: the badges this run just earned (5K, 10K, half marathon), with the finish screen's own
 * section and unlock moment (FinishBadges and its spring, ring pulse and haptic from playSequence,
 * started at the badges' point of the timeline). Plays once per run, ever, never with reduced motion
 * (the end state at once), and waits while a full screen record moment is up (`hold`). A tap skips
 * to the end state. A run that earned none draws nothing.
 */
export function RunBadges({ runId, reduce, hold }: Props) {
  const earned = useRunBadges(runId);
  const root = useRef<HTMLDivElement>(null);
  const has = !!earned && earned.length > 0;
  const { phase, skip } = useSequence(root, `${RUN_BADGES_CLAIM}${runId}`, has && !hold, reduce, { id: 'run-badges', from: FINISH.badgesAt });
  if (!has) return null;
  return (
    <div ref={root} className={styles.badges} data-phase={phase} data-testid="summary-badges" onClick={phase === 'play' ? skip : undefined}>
      <FinishBadges earned={earned} />
    </div>
  );
}
