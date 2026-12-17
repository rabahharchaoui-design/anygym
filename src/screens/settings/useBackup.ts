import { useCallback, useRef } from 'react';
import { backedUpIds } from '../../lib/backupReminder';
import { shareOrDownload } from '../../lib/shareFile';
import { TAP_GUARD_MS } from '../../hooks/useTapGuard';
import type { ToastMessage } from '../../ui/Toast';

let seq = 0;
const toast = (text: string, action?: ToastMessage['action']): ToastMessage => ({ id: 1_000_000 + ++seq, text, ...(action ? { action } : {}) });

/**
 * "Back up" (SPEC 9.1), shared by Settings and the Today reminder: builds the file, opens the share
 * sheet (or saves it), records when, and says what happened in a toast.
 */
export function useBackup(notify: (t: ToastMessage) => void): () => Promise<void> {
  const busy = useRef(false);
  // A backup is quick: a double tap must not make a second file once the first is already out.
  const lastStart = useRef(-Infinity);
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const deliver = useCallback(async (file: File, ids: string[]) => {
    const outcome = await shareOrDownload(file);
    if (outcome === 'cancelled') return;
    if (outcome === 'needs-tap') {
      notifyRef.current(toast('Your backup is ready', { label: 'Share', onPress: () => void deliver(file, ids) }));
      return;
    }
    const done = outcome === 'shared' ? 'Backup ready' : 'Backup saved';
    try {
      const { recordBackup } = await import('../../db/backup');
      await recordBackup(ids);
    } catch {
      // Open bug Dec 10: the file is out but its date could not be saved (even after freeing room), so the
      // reminder will still ask: say so, never a plain "Backup ready" that the reminder then contradicts.
      notifyRef.current(toast(`${done}, but the phone could not note it, so the reminder may still show.`));
      return;
    }
    notifyRef.current(toast(done));
  }, []);

  return useCallback(async () => {
    const now = performance.now();
    if (busy.current || now - lastStart.current < TAP_GUARD_MS) return;
    busy.current = true;
    lastStart.current = now;
    try {
      const now = Date.now();
      // The backup code is its own file, kept out of the first download (Today's reminder uses this hook).
      const { exportBackup, backupFileName, serializeBackup } = await import('../../db/backup');
      const backup = await exportBackup(undefined, now);
      const text = serializeBackup(backup);
      await deliver(new File([text], backupFileName(now), { type: 'application/json' }), backedUpIds(backup));
    } catch {
      notifyRef.current(toast('Could not make the backup. Try again.'));
    } finally {
      busy.current = false;
    }
  }, [deliver]);
}
