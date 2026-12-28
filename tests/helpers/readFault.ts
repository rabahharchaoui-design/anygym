import type { Page } from '@playwright/test';

/** The IndexedDB reads a fault can break. */
type ReadMethod = 'get' | 'getAll' | 'openCursor';
type Seam = { __failStores?: string[]; __readsFailed?: number };

/** Lets a test make reads of chosen tables fail (failReads), on the store and its indexes. Off at each start, so the app loads. */
export const addReadFault = (page: Page, methods: ReadMethod[] = ['get', 'getAll', 'openCursor']) =>
  page.addInitScript((names) => {
    const w = window as unknown as Seam;
    for (const proto of [IDBObjectStore.prototype, IDBIndex.prototype] as unknown as Array<Record<string, (...args: unknown[]) => unknown>>) {
      for (const name of names) {
        const original = proto[name]!;
        proto[name] = function (this: IDBObjectStore | IDBIndex, ...args: unknown[]) {
          const store = 'objectStore' in this ? this.objectStore.name : this.name;
          if (w.__failStores?.includes(store)) {
            w.__readsFailed = (w.__readsFailed ?? 0) + 1;
            throw new DOMException(`injected ${store} read failure`, 'UnknownError');
          }
          return original.apply(this, args);
        };
      }
    }
  }, methods);

/** From now on reads of these tables fail (none: all work again). */
export const failReads = (page: Page, stores: string[]) => page.evaluate((s) => void ((window as unknown as Seam).__failStores = s), stores);

/** How many reads were failed since the page started. */
export const readsFailed = (page: Page) => page.evaluate(() => (window as unknown as Seam).__readsFailed ?? 0);
