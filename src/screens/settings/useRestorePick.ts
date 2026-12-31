// The picked backup file on its way to the restore sheet: read, checked, and refused in plain words
// while a workout or a run is going on. Shared by You's Restore row and the welcome screen (issue 21).
import { useState } from 'react';
import { whyRestoreWaits } from '../../hooks/restoreBackup';
import type { RestoreResult } from '../../db/backup';
import { parseBackup, type Backup } from '../../lib/backup';
import { restoredWords } from '../../lib/restoreWords';
import type { RestoreMode } from './RestoreSheet';

export function useRestorePick() {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [error, setError] = useState('');

  const pick = async (file: File) => {
    setError('');
    let text: string;
    try {
      text = await file.text();
    } catch {
      setError('Could not open that file. Try again.');
      return;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    try {
      const busy = await whyRestoreWaits();
      if (busy) {
        setError(busy);
        return;
      }
    } catch {
      setError('Could not read your workouts. Try again.');
      return;
    }
    setBackup(parsed.backup);
  };

  /** Closes the sheet after a restore and returns what to say about it. */
  const finish = (result: RestoreResult, mode: RestoreMode): string => {
    // Open bug Dec 11: Merge also says how many of the file's workouts were already here, left as they are.
    const text = restoredWords(mode, result.workouts, backup?.tables.sessions.length ?? result.workouts, !!result.run, result.runs);
    setBackup(null);
    // TF1 decision 12: a run not finished came back; the Run tab asks for it again, as at app start.
    if (result.run) void import('../../hooks/runEngine').then((m) => m.runEngine.forgetRestore());
    return text;
  };

  return { backup, error, pick, finish, close: () => setBackup(null), clearError: () => setError('') };
}
