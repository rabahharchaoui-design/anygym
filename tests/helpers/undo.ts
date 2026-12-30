// The app's own Undo window, so a test that waits it out follows the app if the time changes.
import type { Page } from '@playwright/test';
import { UNDO_MS } from '../../src/lib/undoQueue';

/** A page clock run this far has closed every Undo. */
export const PAST_UNDO_MS = UNDO_MS + 1000;

/** The other copy's Bring it back for the first `n` sets, written behind the app's back: no change is announced to this one. */
export const backElsewhere = (page: Page, n = 1) =>
  page.evaluate(
    (n) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['sets', 'tombstones', 'kv'], 'readwrite');
          const all = tx.objectStore('tombstones').getAll();
          all.onsuccess = () => {
            for (const t of all.result.slice(0, n)) {
              tx.objectStore('sets').put(t.set);
              tx.objectStore('kv').put({ key: `anygym-restored:${t.sessionId}:${t.id}`, value: t.token, at: Date.now() });
              tx.objectStore('tombstones').delete(t.id);
            }
          };
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    n,
  );
