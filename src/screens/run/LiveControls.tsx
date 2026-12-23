import { LockIcon } from '../../ui/icons';
import { useTapGuard } from '../../hooks/useTapGuard';
import { Button } from '../../ui/Button';
import { tick } from '../../ui/haptics';
import { HoldButton } from './HoldButton';
import styles from './LiveControls.module.css';

/** TF1-run: what the hold controls ask when activated without a held finger (HoldConfirm). */
const END_ASK = { title: 'End run', line: 'The run stops here and is saved.', action: 'End run' };
const UNLOCK_ASK = { title: 'Unlock', line: 'The controls work again.', action: 'Unlock' };

type Props = {
  /** Paused by hand: the big words resume. */
  paused: boolean;
  locked: boolean;
  /** TF1: End is being saved: nothing here acts until the write settles. */
  ending: boolean;
  onPause: () => void;
  onResume: () => void;
  onLock: () => void;
  onUnlock: () => void;
  onEnd: () => void;
};

/**
 * The foot of the live run (SPEC 12.2, PLAN M2, board 06): "Pause" (or "Resume") as the biggest
 * words over the ice line, full width; under it "Hold to end" as small words over a track that fills
 * while held, and "Lock" as a word on the right. Each keeps its place for the whole run. A locked
 * screen shows one thing only: hold to unlock.
 */
export function LiveControls({ paused, locked, ending, onPause, onResume, onLock, onUnlock, onEnd }: Props) {
  const main = useTapGuard(() => {
    tick();
    if (paused) onResume();
    else onPause();
  });
  if (locked) {
    return (
      <div className={styles.controls} data-testid="live-controls" data-locked>
        <HoldButton label="Hold to unlock" caption="Hold to unlock" big onDone={onUnlock} testId="live-unlock" ask={UNLOCK_ASK}>
          <LockIcon width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
        </HoldButton>
      </div>
    );
  }
  return (
    <div className={styles.controls} data-testid="live-controls" data-ending={ending || undefined}>
      <Button size="xl" fit className={styles.main} data-paused={paused || undefined} disabled={ending} aria-label={paused ? 'Resume the run' : 'Pause the run'} data-testid={paused ? 'live-resume' : 'live-pause'} onClick={main}>
        {paused ? 'Resume' : 'Pause'}
      </Button>
      <div className={styles.row}>
        <HoldButton label="Hold to end the run" caption="Hold to end" onDone={onEnd} testId="live-end" ask={END_ASK} disabled={ending} />
        <button type="button" className={styles.lock} aria-label="Lock the screen" data-testid="live-lock" disabled={ending} onClick={onLock}>
          <LockIcon width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
          Lock
        </button>
      </div>
    </div>
  );
}
