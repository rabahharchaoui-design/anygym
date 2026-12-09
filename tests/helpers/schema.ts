// The app's IndexedDB version, for upgrade tests: an old shaped database must end at the CURRENT
// schema, whatever step that is now. Dexie stores version n as n * 10 in IndexedDB.

import type { Page } from '../fixtures';
import { DB_NAME, SCHEMA_VERSION } from '../../src/db/schema';

export const CURRENT_IDB_VERSION = SCHEMA_VERSION * 10;

/** The version of the app's database as IndexedDB reports it (opens and closes it, no upgrade). */
export const idbVersion = (page: Page): Promise<number> =>
  page.evaluate(
    (name) =>
      new Promise<number>((r) => {
        const q = indexedDB.open(name);
        q.onsuccess = () => {
          const v = q.result.version;
          q.result.close();
          r(v);
        };
      }),
    DB_NAME,
  );
