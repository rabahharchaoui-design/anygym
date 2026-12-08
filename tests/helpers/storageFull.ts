// Storage full on set writes, installed into the page by the test (never shipped in the app):
//   storageFullOnSets(page)   before the app loads: the next `n` readwrite transactions on the
//                             sets store throw QuotaExceededError ("disk full"), n set by
//   failSetWrites(page, n)    arms it for the next n writes.
// Since R10 (src/lib/storageFull.ts saveFreeingRoom) a write that hits storage full frees the
// picture caches and tries once more, so one error is absorbed by that retry and two make the
// save fail for real.

import type { Page } from '../fixtures';

export async function storageFullOnSets(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __fails?: number };
    const tx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, s: string | string[], m?: IDBTransactionMode, o?: IDBTransactionOptions) {
      const names = typeof s === 'string' ? [s] : [...s];
      if ((w.__fails ?? 0) > 0 && m === 'readwrite' && names.includes('sets')) {
        w.__fails = (w.__fails ?? 0) - 1;
        throw new DOMException('disk full', 'QuotaExceededError');
      }
      return tx.call(this, s, m, o);
    } as typeof IDBDatabase.prototype.transaction;
  });
}

export const failSetWrites = (page: Page, n: number): Promise<void> =>
  page.evaluate((k) => void ((window as unknown as { __fails: number }).__fails = k), n);

/** How many armed failures are still unused (0 once both the save and its one retry hit them). */
export const setWriteFailsLeft = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __fails?: number }).__fails ?? 0);
