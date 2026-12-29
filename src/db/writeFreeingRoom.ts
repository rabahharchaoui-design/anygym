// One write to the phone's database that makes its own room (lib/storageFull.ts): on a full phone the
// cached pictures go once and the whole transaction, rolled back by the failure, runs once more.
// `write` may run twice: everything it does belongs to the transaction, everything else goes after it.
import Dexie, { type Table } from 'dexie';
import { saveFreeingRoom } from '../lib/storageFull';
import type { AnyGymDB } from './schema';

/**
 * Runs `write` in one readwrite transaction over `tables`. Called inside a transaction of the same
 * database it only joins it: a failure has already rolled that one back, so only the outermost write
 * can try again, and it reruns all of it.
 */
export function writeFreeingRoom<T>(db: AnyGymDB, tables: Table[], write: () => T | PromiseLike<T>): Promise<T> {
  const run = () => db.transaction('rw', tables, write);
  return Dexie.currentTransaction?.db === db ? run() : saveFreeingRoom(run);
}
