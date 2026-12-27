// The first screen's foot (issue 21): Continue as on every question, and under it, on the right, a quiet "Restore a
// backup", so someone coming back restores before the questions set up a gym. The file picker, its
// checks and the sheet are You's own (screens/settings/).
import { useRef, useState, type ComponentProps } from 'react';
import { phoneIsNew, welcomeAnswered } from '../../hooks/restoreBackup';
import type { RestoreResult } from '../../db/backup';
import { BottomCTA } from '../../ui/BottomCTA';
import { Button } from '../../ui/Button';
import { FilePicker, JSON_FILES } from '../../ui/FilePicker';
import { useNav } from '../../ui/nav';
import { RestoreSheet, type RestoreMode } from '../settings/RestoreSheet';
import { useRestorePick } from '../settings/useRestorePick';
import styles from './Intake.module.css';

export function WelcomeFoot(cta: ComponentProps<typeof BottomCTA>) {
  const go = useNav();
  const picker = useRef<HTMLInputElement>(null);
  const restore = useRestorePick();
  const [newPhone, setNewPhone] = useState(false);
  const [left, setLeft] = useState(false);

  const pick = async (file: File) => {
    setLeft(false);
    // Asked before the sheet opens; the restore asks again in its own transaction.
    setNewPhone(await phoneIsNew().catch(() => false));
    await restore.pick(file);
  };
  const done = async (result: RestoreResult, mode: RestoreMode) => {
    const toast = restore.finish(result, mode);
    if (await welcomeAnswered()) go('/', { kind: 'fade', replace: true, state: { toast } });
    else setLeft(true);
  };

  return (
    <>
      <BottomCTA
        {...cta}
        above={
          restore.error ? (
            <p className={styles.error} role="alert" data-testid="welcome-restore-error">
              {restore.error}
            </p>
          ) : left ? (
            <p className={styles.restored} role="status">
              Backup restored. Your gym stays as it was. A few questions are left.
            </p>
          ) : null
        }
        aside={
          <Button variant="link" className={styles.restore} onClick={() => picker.current?.click()} data-testid="welcome-restore">
            Restore a backup
          </Button>
        }
      />
      <FilePicker ref={picker} accept={JSON_FILES} onFile={(f) => void pick(f)} testId="welcome-restore-file" />
      <RestoreSheet backup={restore.backup} newPhone={newPhone} onClose={restore.close} onDone={(r, m) => void done(r, m)} />
    </>
  );
}
