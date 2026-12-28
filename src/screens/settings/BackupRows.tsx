// You → Backup and restore (SPEC 9.1 to 9.3, PLAN 1.8, M14): Back up, Restore and Import history
// as plain rows, with their hidden file pickers, the restore sheet and the plain error line.
// Moved out of SettingsScreen as is: what each row does and saves is unchanged.
import { useRef, useState } from 'react';
import { useNav } from '../../ui/nav';
import type { ToastMessage } from '../../ui/Toast';
import { parseImportText } from '../../lib/import/anygymImportV1';
import type { RestoreResult } from '../../db/backup';
import { importDraft } from './importDraft';
import { RestoreSheet, type RestoreMode } from './RestoreSheet';
import { useBackup } from './useBackup';
import { useRestorePick } from './useRestorePick';
import styles from '../Settings.module.css';
import { BusyLabel } from '../../ui/BusyLabel';
import { FilePicker, JSON_FILES } from '../../ui/FilePicker';
import { usePending } from '../../hooks/usePending';

type Props = {
  /** False until there is an active gym: imported sets need one. */
  canImport: boolean;
  /** Shows a toast on You (one toast spot per screen). */
  toast: (make: (id: number) => ToastMessage) => void;
  setToast: (t: ToastMessage | null) => void;
  /** A backup came in (Merge or Replace). */
  onRestored: () => void;
};

export function BackupRows({ canImport, toast, setToast, onRestored }: Props) {
  const go = useNav();
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const restore = useRestorePick();
  const backUp = useBackup(setToast);
  // PLAN POL2: Back up shows its bar while the file is made and handed over (read only: the same promise).
  const backing = usePending();

  const pickFile = async (file: File) => {
    setImportError('');
    restore.clearError();
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportError('Could not open that file. Try again.');
      return;
    }
    const parsed = parseImportText(text);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    importDraft.set(parsed);
    go('/settings/import', { kind: 'push' });
  };

  const pickBackup = (file: File) => {
    setImportError('');
    void restore.pick(file);
  };

  const restored = (result: RestoreResult, mode: RestoreMode) => {
    const text = restore.finish(result, mode);
    toast((id) => ({ id, text }));
    onRestored();
  };

  return (
    <section className={styles.group} aria-labelledby="set-data">
      <h2 id="set-data" className={styles.groupTitle}>
        Backup and restore
      </h2>
      <div className={styles.card}>
        <button type="button" className={`${styles.linkRow} pressable`} onClick={() => void backing.track(backUp())} aria-busy={backing.busy || undefined} data-testid="backup">
          <span className={styles.unitText}>
            <span className={styles.unitLabel}>
              <BusyLabel busy={backing.busy}>Back up</BusyLabel>
            </span>
            <span className={styles.unitHint}>Save everything to one file you keep, in Files or anywhere you like.</span>
          </span>
        </button>
        <button type="button" className={`${styles.linkRow} pressable`} onClick={() => restoreRef.current?.click()} data-testid="restore">
          <span className={styles.unitText}>
            <span className={styles.unitLabel}>Restore</span>
            <span className={styles.unitHint}>Bring back your workouts from a backup file.</span>
          </span>
        </button>
        <FilePicker ref={restoreRef} accept={JSON_FILES} onFile={pickBackup} testId="restore-file" />
        <button type="button" className={`${styles.linkRow} pressable`} disabled={!canImport} onClick={() => fileRef.current?.click()} data-testid="import-history">
          <span className={styles.unitText}>
            <span className={styles.unitLabel}>Import history</span>
            <span className={styles.unitHint}>Bring in your past workouts from an AnyGym history file. You check every set first.</span>
          </span>
        </button>
        <FilePicker ref={fileRef} accept={JSON_FILES} onFile={(f) => void pickFile(f)} testId="import-file" />
      </div>
      <p className={styles.error} role="status" data-testid="import-error">
        {restore.error || importError}
      </p>
      <RestoreSheet backup={restore.backup} onClose={restore.close} onDone={restored} />
    </section>
  );
}
