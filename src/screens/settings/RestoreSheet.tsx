import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../ui/Sheet';
import { ActiveRunError, ActiveWorkoutError, PhoneInUseError, restoreMerge, restoreReplace, type RestoreResult } from '../../db/backup';
import { summarize, summaryLine, type Backup } from '../../lib/backup';
import styles from './Restore.module.css';
import { BusyLabel } from '../../ui/BusyLabel';
import { Button } from '../../ui/Button';

export type RestoreMode = 'merge' | 'replace';

type Props = {
  backup: Backup | null;
  /** Issue 21, the welcome screen on a phone with nothing on it: one Restore, no Merge or Replace to choose. */
  newPhone?: boolean;
  onClose: () => void;
  onDone: (result: RestoreResult, mode: RestoreMode) => void;
};

/** How long "Replace" waits for its second tap before it goes back to asking. */
const ARM_MS = 5000;

function whyFailed(e: unknown): string {
  if (e instanceof ActiveRunError) return 'Finish your run first.';
  if (e instanceof ActiveWorkoutError) return 'Finish your workout first.';
  if (e instanceof PhoneInUseError) return 'This phone has workouts or answers on it now. Close this and pick the file again.';
  return 'Could not restore. Nothing was changed. Try again.';
}

/**
 * Restore (SPEC 9.2): what the backup holds, then Merge or Replace everything. Replacing deletes
 * what is on the phone, so it takes a second tap (SPEC 13.1).
 */
export function RestoreSheet({ backup, newPhone = false, onClose, onDone }: Props) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  // PLAN POL2: which choice is running, so its own words give way to the bar (read only, beside busy).
  const [running, setRunning] = useState<RestoreMode | null>(null);
  const [error, setError] = useState('');
  // Keeps its words while it slides away after closing.
  const shown = useRef(backup);
  if (backup) shown.current = backup;
  const b = shown.current;

  useEffect(() => {
    setArmed(false);
    setBusy(false);
    setError('');
  }, [backup]);

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), ARM_MS);
    return () => window.clearTimeout(t);
  }, [armed]);

  const run = async (mode: RestoreMode) => {
    if (!backup || busy) return;
    setBusy(true);
    setRunning(mode);
    setError('');
    try {
      const result = mode === 'merge' ? await restoreMerge(backup) : await restoreReplace(backup, undefined, undefined, { newPhoneOnly: newPhone });
      onDone(result, mode);
    } catch (e) {
      setError(whyFailed(e));
      setArmed(false);
    } finally {
      setBusy(false);
      setRunning(null);
    }
  };

  return (
    <Sheet open={backup !== null} onClose={onClose} label="Restore backup">
      {b && (
        <div className={styles.body}>
          <h2 className={styles.title}>Restore this backup?</h2>
          <p className={`${styles.summary} num`} data-testid="restore-summary">
            {summaryLine(summarize(b))}
          </p>
          {newPhone ? (
            <Button onClick={() => void run('replace')} disabled={busy} busy={busy} data-testid="restore-new-phone">
              Restore
            </Button>
          ) : (
            <>
              <button type="button" className={`${styles.choice} pressable`} disabled={busy} aria-busy={running === 'merge' || undefined} onClick={() => void run('merge')} data-testid="restore-merge">
                <span className={styles.choiceLabel}>
                  <BusyLabel busy={running === 'merge'}>Merge</BusyLabel>
                </span>
                <span className={styles.choiceHint}>Adds workouts that are not on this phone. Keeps everything here.</span>
              </button>
              <button
                type="button"
                className={`${styles.choice} pressable`}
                data-variant="danger"
                data-armed={armed || undefined}
                disabled={busy}
                aria-busy={running === 'replace' || undefined}
                onClick={() => (armed ? void run('replace') : setArmed(true))}
                data-testid="restore-replace"
              >
                {/* Both wordings sit in one grid cell, the hidden one keeping its space: no size change between taps. */}
                <span className={styles.swap}>
                  <span className={styles.choiceLabel} aria-hidden={armed || undefined} data-off={armed || undefined}>
                    Replace everything
                  </span>
                  <span className={styles.choiceLabel} aria-hidden={!armed || undefined} data-off={!armed || undefined}>
                    <BusyLabel busy={running === 'replace'}>Replace</BusyLabel>
                  </span>
                </span>
                <span className={styles.swap}>
                  <span className={styles.choiceHint} aria-hidden={armed || undefined} data-off={armed || undefined}>
                    Deletes what is on this phone, then puts this backup in.
                  </span>
                  <span className={styles.choiceHint} aria-hidden={!armed || undefined} data-off={!armed || undefined}>
                    Tap again. What is on this phone now is deleted.
                  </span>
                </span>
              </button>
            </>
          )}
          <p className={styles.error} role="status" data-testid="restore-error">
            {error}
          </p>
        </div>
      )}
    </Sheet>
  );
}
