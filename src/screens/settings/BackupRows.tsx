// You → Backup and restore (SPEC 9.1 to 9.3, PLAN 1.8, M14): Back up, Restore and Import history
// as plain rows, with their hidden file pickers, the restore sheet and the plain error line.
// Moved out of SettingsScreen as is: what each row does and saves is unchanged.
import { useRef, useState } from 'react';
import { useNav } from '../../ui/nav';
import type { ToastMessage } from '../../ui/Toast';
import { parseImportText } from '../../lib/import/anygymImportV1';
import { parseBackup, type Backup } from '../../lib/backup';
import { restoredWords } from '../../lib/restoreWords';
import type { RestoreResult } from '../../db/backup';
import { importDraft } from './importDraft';
import { RestoreSheet, type RestoreMode } from './RestoreSheet';
import { useBackup } from './useBackup';
import styles from '../Settings.module.css';
import { BusyLabel } from '../../ui/BusyLabel';
import { usePending } from '../../hooks/usePending';

type Props = {
  /** False until there is an active gym: imported sets need one. */
  canImport: boolean;
  /** Shows a toast on You (one toast spot per screen). */
  toast: (make: (id: number) => ToastMessage) => void;
  setToast: (t: ToastMessage | null) => void;
  /** Why a restore must wait (a workout or a run going on), or null; read through You. Throws if it cannot tell. */
  whyBusy: () => Promise<string | null>;
};

export function BackupRows({ canImport, toast, setToast, whyBusy }: Props) {
  const go = useNav();
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState<Backup | null>(null);
  const backUp = useBackup(setToast);
  // PLAN POL2: Back up shows its bar while the file is made and handed over (read only: the same promise).
  const backing = usePending();

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError('');
    setRestoreError('');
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

  const pickBackup = async (file: File | undefined) => {
    if (!file) return;
    setRestoreError('');
    setImportError('');
    let text: string;
    try {
      text = await file.text();
    } catch {
      setRestoreError('Could not open that file. Try again.');
      return;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setRestoreError(parsed.error);
      return;
    }
    try {
      const busy = await whyBusy();
      if (busy) {
        setRestoreError(busy);
        return;
      }
    } catch {
      setRestoreError('Could not read your workouts. Try again.');
      return;
    }
    setRestoring(parsed.backup);
  };

  const restored = (result: RestoreResult, mode: RestoreMode) => {
    // Open bug Dec 11: Merge also says how many of the file's workouts were already here, left as they are.
    const text = restoredWords(mode, result.workouts, restoring?.tables.sessions.length ?? result.workouts, !!result.run);
    setRestoring(null);
    toast((id) => ({ id, text }));
    // TF1 decision 12: a run not finished came back; the Run tab asks for it again, as at app start.
    if (result.run) void import('../../hooks/runEngine').then((m) => m.runEngine.forgetRestore());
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
        <input
          ref={restoreRef}
          type="file"
          accept=".json,application/json"
          className={styles.file}
          tabIndex={-1}
          aria-hidden="true"
          data-testid="restore-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void pickBackup(file);
          }}
        />
        <button type="button" className={`${styles.linkRow} pressable`} disabled={!canImport} onClick={() => fileRef.current?.click()} data-testid="import-history">
          <span className={styles.unitText}>
            <span className={styles.unitLabel}>Import history</span>
            <span className={styles.unitHint}>Bring in your past workouts from an AnyGym history file. You check every set first.</span>
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className={styles.file}
          tabIndex={-1}
          aria-hidden="true"
          data-testid="import-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void pickFile(file);
          }}
        />
      </div>
      <p className={styles.error} role="status" data-testid="import-error">
        {restoreError || importError}
      </p>
      <RestoreSheet backup={restoring} onClose={() => setRestoring(null)} onDone={restored} />
    </section>
  );
}
