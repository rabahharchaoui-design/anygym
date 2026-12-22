import { BottomCTA } from '../../../ui/BottomCTA';
import { Button } from '../../../ui/Button';
import { dayTitle } from '../../plans/planWords';
import type { FinishData } from './useFinishData';
import styles from './Bar.module.css';

type Props = {
  data: FinishData;
  ready: boolean;
  /** Done works whether or not the screen could read the workout back (it is saved either way, PLAN 1.7f). */
  canDone: boolean;
  saving: boolean;
  onDone: () => void;
  onChange: () => void;
  onShare: () => void;
  shareNote: string;
};

/**
 * The pinned foot (docs/finish-celebration.md Sequence 7): always on screen above the home indicator
 * (BottomCTA owns the safe area): "Done" in big words over the full width ice line and "Share" in
 * small quiet words at the right of the same row (one row, about 80 pt plus the safe area), the quiet
 * "Next up" line above them on a plan day (PLAN 2.0a, with Change), every target 44 pt at least. It never animates in, so Done is there at once.
 */
export function FinishBar({ data, ready, canDone, saving, onDone, onChange, onShare, shareNote }: Props) {
  const { nextDay, resting, progress, nextIndex, dayIndex, d, changeFailed } = data;
  return (
    <BottomCTA
      className={styles.bar}
      onPress={onDone}
      disabled={!canDone || saving}
      testId="finish-bar"
      above={
        <>
          {nextDay && d ? (
            <div className={styles.row}>
              <div className={styles.next}>
                <div className={styles.nextCopy}>
                  <p className={styles.nextText} data-testid="finish-next" aria-live="polite">
                    <span className={styles.nextLead}>Next up:</span>{' '}
                    <span className={styles.nextDay} data-truncate-ok>
                      {dayTitle(nextDay.n, nextDay.name)}
                    </span>
                  </p>
                  {/* Why (gate P3): the same day again because not enough of it was done; real counts. */}
                  {resting ? (
                    <p className={styles.nextWhy} data-testid="finish-next-rest">
                      After a rest, <span className={styles.keep}>{resting.ready.charAt(0).toLowerCase() + resting.ready.slice(1, -1)}</span>
                    </p>
                  ) : progress && nextIndex === dayIndex && progress.planned > 0 ? (
                    <p className={styles.nextWhy} data-testid="finish-next-why">
                      Day {nextDay.n} again · you did <span className={styles.together}>{progress.logged} of {progress.planned} sets</span>
                    </p>
                  ) : null}
                </div>
                <button type="button" className={`${styles.change} pressable`} onClick={onChange} aria-label={`Change the next day, now Day ${nextDay.n}`} data-testid="finish-change">
                  Change
                </button>
              </div>
            </div>
          ) : null}
          {/* On Done's row, right aligned on its baseline, over the end of its line (one row, not two). */}
          <Button variant="quiet" size="md" className={styles.share} onClick={onShare} disabled={!ready} data-testid="finish-share">
            Share
          </Button>
          {changeFailed && (
            <p className={styles.nextError} role="status">
              Could not change the day. Try again.
            </p>
          )}
          {shareNote ? (
            <p className={styles.shareNote} role="status" data-testid="finish-share-note">
              {shareNote}
            </p>
          ) : null}
        </>
      }
    >
      Done
    </BottomCTA>
  );
}
